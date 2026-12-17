import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

interface LoginBody {
  accessToken: string;
  user: {
    sub: string;
    role: string;
    storeId?: string;
  };
}

interface ProductBody {
  id: string;
  name: string;
  storeId: string;
  stock: number;
  reserved: number;
  availableStock: number;
  isOutOfStock: boolean;
}

interface OrderBody {
  id: string;
  orderCode: string;
  storeId: string;
  status: string;
  total: number;
  discountAmount: number;
  coinsRedeemed: number;
  paymentMethod: string;
  paymentStatus: string;
  paymentReference: string | null;
  pointsEarned: number;
}

describe('LOCALLOOP Full-Stack API (PostgreSQL E2E)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.USE_EMBEDDED_PG = 'true';
    process.env.JWT_SECRET = 'test-secret-localloop';
    process.env.AUTO_SEED = 'true';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('enforces role isolation, stock reservation/deduction, split orders, loyalty, and demo reset', async () => {
    const server = app.getHttpServer();

    // 1. Demo logins
    const retailerLogin = await request(server)
      .post('/api/auth/demo/retailer')
      .expect(201);
    const retailer = retailerLogin.body as LoginBody;
    expect(retailer.user.role).toBe('retailer');

    const customerLogin = await request(server)
      .post('/api/auth/demo/customer')
      .expect(201);
    const customer = customerLogin.body as LoginBody;
    expect(customer.user.role).toBe('customer');

    // 2. Role isolation checks
    await request(server)
      .get('/api/cart')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .expect(403);

    await request(server)
      .get('/api/products/mine')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(403);

    // 3. Retailer creates a new product -> customer sees it immediately
    const createProd = await request(server)
      .post('/api/products')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({
        name: 'Organic Country Jaggery',
        category: 'Grocery',
        variant: '1 kg',
        description: 'Pure palm jaggery blocks',
        costPrice: 95,
        price: 130,
        mrp: 150,
        stock: 6,
        lowStockThreshold: 3,
      })
      .expect(201);
    const newProduct = createProd.body as ProductBody;
    expect(newProduct.availableStock).toBe(6);

    const searchRes = await request(server)
      .get('/api/products?search=Jaggery')
      .expect(200);
    const foundProducts = searchRes.body as ProductBody[];
    expect(foundProducts.some((p) => p.id === newProduct.id)).toBe(true);

    // 4. Out-of-stock product blocked from cart
    const allProdsRes = await request(server).get('/api/products').expect(200);
    const allProds = allProdsRes.body as ProductBody[];
    const outOfStockProd = allProds.find((p) => p.isOutOfStock);
    expect(outOfStockProd).toBeDefined();

    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ productId: outOfStockProd!.id, qty: 1 })
      .expect(409);

    // 5. Ordering more than available stock is blocked
    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ productId: newProduct.id, qty: 10 })
      .expect(409);

    // 6. Multi-store cart (Nandi Provisions + Koramangala Wellness Pharma) splits into 2 orders with UPI
    const kaveriProd = allProds.find(
      (p) => p.storeId !== newProduct.storeId && p.availableStock >= 2,
    );
    expect(kaveriProd).toBeDefined();

    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ productId: newProduct.id, qty: 2 })
      .expect(201);

    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ productId: kaveriProd!.id, qty: 1 })
      .expect(201);

    const idempotencyKey = 'test-checkout-key-1';
    const checkoutRes = await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({
        mode: 'Pickup',
        paymentMethod: 'UPI',
        paymentDetails: { upiId: 'karthik@okaxis' },
        idempotencyKey,
      })
      .expect(201);

    const createdOrders = checkoutRes.body as OrderBody[];
    expect(createdOrders).toHaveLength(2);
    expect(createdOrders[0].paymentMethod).toBe('UPI');
    expect(createdOrders[0].paymentStatus).toBe('Paid');
    expect(createdOrders[0].paymentReference).toContain('PAY-UPI-');

    // Duplicate submit with same idempotencyKey returns identical orders without double-reserving
    const dupCheckout = await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ mode: 'Pickup', idempotencyKey })
      .expect(201);
    expect((dupCheckout.body as OrderBody[]).map((o) => o.id).sort()).toEqual(
      createdOrders.map((o) => o.id).sort(),
    );

    // Verify stock was reserved (6 - 2 = 4 available)
    const afterReserve = await request(server)
      .get('/api/products?search=Jaggery')
      .expect(200);
    const jaggeryReserved = (afterReserve.body as ProductBody[]).find(
      (p) => p.id === newProduct.id,
    )!;
    expect(jaggeryReserved.reserved).toBe(2);
    expect(jaggeryReserved.availableStock).toBe(4);

    // 7. Retailer accepts, marks Ready, and Completes their order -> deducts stock & awards loyalty
    const muruganOrder = createdOrders.find(
      (o) => o.storeId === retailer.user.storeId,
    )!;
    expect(muruganOrder).toBeDefined();

    // Another store's order must NOT be editable by Sri Murugan Provisions
    const otherOrder = createdOrders.find(
      (o) => o.storeId !== retailer.user.storeId,
    )!;
    await request(server)
      .patch(`/api/orders/${otherOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Accepted' })
      .expect(403);

    // Customer cancels otherOrder (Pending -> Cancelled releases reservation)
    await request(server)
      .patch(`/api/orders/${otherOrder.id}/status`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ status: 'Cancelled' })
      .expect(200);

    // Retailer accepts muruganOrder -> stock goes 6 -> 4, reserved goes 2 -> 0
    await request(server)
      .patch(`/api/orders/${muruganOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Accepted' })
      .expect(200);

    const afterAccept = await request(server)
      .get('/api/products?search=Jaggery')
      .expect(200);
    const jaggeryAccepted = (afterAccept.body as ProductBody[]).find(
      (p) => p.id === newProduct.id,
    )!;
    expect(jaggeryAccepted.stock).toBe(4);
    expect(jaggeryAccepted.reserved).toBe(0);

    // Loyalty before completion = 42 (29 + 13 from seeded ₹1,450 + ₹680 orders)
    const loyaltyBefore = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);
    expect((loyaltyBefore.body as { pointsBalance: number }).pointsBalance).toBe(42);

    await request(server)
      .patch(`/api/orders/${muruganOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Ready' })
      .expect(200);

    const completedRes = await request(server)
      .patch(`/api/orders/${muruganOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Completed' })
      .expect(200);
    const completedOrder = completedRes.body as OrderBody;
    expect(completedOrder.pointsEarned).toBe(5); // floor(260 / 50) = 5 Loyalty Coins

    const loyaltyAfter = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);
    const passport = loyaltyAfter.body as {
      pointsBalance: number;
      rewards: Array<{ id: string; pointsCost: number }>;
    };
    expect(passport.pointsBalance).toBe(47);

    // Top up +75 Coins via a ₹3,750 order so Karthik reaches 122 Coins and redeems the 100-coin (₹10) starter voucher
    const firstReward = passport.rewards.find((r) => r.pointsCost === 100)!;
    expect(firstReward).toBeDefined();

    await request(server)
      .post('/api/loyalty/redeem')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ rewardId: firstReward.id })
      .expect(409);

    const silkProdRes = await request(server)
      .post('/api/products')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({
        name: 'Mysore Silk Gift Hamper',
        category: 'Clothing',
        variant: 'Festival Box',
        description: 'Pure silk festive gift pack',
        costPrice: 3100,
        price: 3750,
        mrp: 4200,
        stock: 2,
        lowStockThreshold: 1,
      })
      .expect(201);
    const silkProd = silkProdRes.body as ProductBody;

    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ productId: silkProd.id, qty: 1 })
      .expect(201);

    const silkCheckout = await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ mode: 'Pickup', paymentMethod: 'COD', idempotencyKey: 'voucher-topup-order' })
      .expect(201);
    const silkOrder = (silkCheckout.body as OrderBody[])[0];

    await request(server)
      .patch(`/api/orders/${silkOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Accepted' })
      .expect(200);
    await request(server)
      .patch(`/api/orders/${silkOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Completed' })
      .expect(200);

    const redeemRes = await request(server)
      .post('/api/loyalty/redeem')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ rewardId: firstReward.id })
      .expect(201);
    expect((redeemRes.body as { reward: { discountValue: number } }).reward.discountValue).toBe(10);
    expect((redeemRes.body as { passport: { pointsBalance: number } }).passport.pointsBalance).toBe(
      22,
    );

    // 8. FIND IT FOR ME: Customer creates -> Retailer replies -> Customer selects reply
    const reqCreate = await request(server)
      .post('/api/requests')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ itemName: 'Organic Turmeric Powder 500g', category: 'Grocery' })
      .expect(201);
    const createdReqId = (reqCreate.body as Array<{ id: string }>)[0].id;

    const replyRes = await request(server)
      .post(`/api/requests/${createdReqId}/replies`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ quotedPrice: 145, availableQty: 5, message: 'Fresh Karnataka turmeric available' })
      .expect(201);
    const repliedReq = (
      replyRes.body as Array<{ id: string; replies: Array<{ id: string }> }>
    ).find((r) => r.id === createdReqId)!;
    expect(repliedReq.replies).toHaveLength(1);

    await request(server)
      .post(`/api/requests/${createdReqId}/select-reply/${repliedReq.replies[0].id}`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(201);

    // 9. Bangalore City & Bengaluru Rural region filtering
    const summaryRes = await request(server).get('/api/stores/summary').expect(200);
    const summaryBody = summaryRes.body as {
      bangaloreCityShops: number;
      bengaluruRuralShops: number;
    };
    expect(summaryBody.bangaloreCityShops).toBe(6);
    expect(summaryBody.bengaluruRuralShops).toBe(4);

    const ruralStoresRes = await request(server)
      .get('/api/stores?region=Bengaluru%20Rural')
      .expect(200);
    expect((ruralStoresRes.body as Array<{ region: string }>).length).toBe(4);
    expect(
      (ruralStoresRes.body as Array<{ region: string }>).every(
        (s) => s.region === 'Bengaluru Rural',
      ),
    ).toBe(true);

    // 10. Payment validation, Loyalty Coin discount (10 Coins = ₹1), and Cancel refund
    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ productId: newProduct.id, qty: 1 })
      .expect(201);

    await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({
        mode: 'Pickup',
        paymentMethod: 'UPI',
        paymentDetails: { upiId: 'invalid-upi' },
      })
      .expect(400);

    await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({
        mode: 'Pickup',
        paymentMethod: 'COD',
        coinsToUse: 5,
      })
      .expect(400);

    const coinCheckout = await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({
        mode: 'Pickup',
        paymentMethod: 'Credit Card',
        paymentDetails: {
          cardHolder: 'Karthik S',
          cardLast4: '4242',
          expiry: '08/28',
        },
        coinsToUse: 10,
        idempotencyKey: 'coin-discount-test',
      })
      .expect(201);
    const coinOrder = (coinCheckout.body as OrderBody[])[0];
    expect(coinOrder.coinsRedeemed).toBe(10);
    expect(coinOrder.discountAmount).toBe(1); // 10 Coins = ₹1
    expect(coinOrder.total).toBe(129); // 130 - 1
    expect(coinOrder.paymentStatus).toBe('Paid');
    expect(coinOrder.paymentReference).toContain('PAY-CC-');

    const refundedRes = await request(server)
      .patch(`/api/orders/${coinOrder.id}/status`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ status: 'Cancelled' })
      .expect(200);
    expect((refundedRes.body as OrderBody).paymentStatus).toBe('Refunded');

    const loyaltyAfterRefund = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);
    expect((loyaltyAfterRefund.body as { pointsBalance: number }).pointsBalance).toBe(22);

    // 11. High-value ₹15,000+ single order bonus (+100 Loyalty Coins)
    const highValueProdRes = await request(server)
      .post('/api/products')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({
        name: 'Commercial Inverter Stabilizer',
        category: 'Electronics',
        variant: '5 kVA Unit',
        description: 'High capacity stabilizer for shops',
        costPrice: 12500,
        price: 15000,
        mrp: 17500,
        stock: 3,
        lowStockThreshold: 1,
      })
      .expect(201);
    const highValueProd = highValueProdRes.body as ProductBody;

    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ productId: highValueProd.id, qty: 1 })
      .expect(201);

    const bonusCheckout = await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({
        mode: 'Pickup',
        paymentMethod: 'Debit Card',
        paymentDetails: {
          cardHolder: 'Karthik S',
          cardLast4: '8899',
          expiry: '09/29',
        },
        idempotencyKey: 'bonus-15k-test',
      })
      .expect(201);
    const bonusOrder = (bonusCheckout.body as OrderBody[])[0];

    await request(server)
      .patch(`/api/orders/${bonusOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Accepted' })
      .expect(200);
    const bonusDone = await request(server)
      .patch(`/api/orders/${bonusOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Completed' })
      .expect(200);
    // 15000 / 50 = 300 + 100 bonus = 400 Loyalty Coins
    expect((bonusDone.body as OrderBody).pointsEarned).toBe(400);

    // 12. Order Prediction for Next Month (Retailer allowed, Customer forbidden)
    await request(server)
      .get('/api/orders/prediction')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(403);

    const predRes = await request(server)
      .get('/api/orders/prediction')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .expect(200);
    const pred = predRes.body as {
      predictedNextMonthOrders: number;
      predictedNextMonthRevenue: number;
      skuForecasts: Array<{ productName: string }>;
    };
    expect(pred.predictedNextMonthOrders).toBeGreaterThan(0);
    expect(pred.predictedNextMonthRevenue).toBeGreaterThan(0);
    expect(pred.skuForecasts.length).toBeGreaterThan(0);

    // 13. Feedback form for both ends (Customer & Retailer)
    await request(server)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({
        rating: 5,
        category: 'Loyalty & Coins',
        comment: 'The ₹15,000 bonus +100 Loyalty Coins credited smoothly!',
      })
      .expect(201);

    const fbRetailerRes = await request(server)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({
        rating: 5,
        category: 'Retailer Tools',
        comment: 'Next month prediction table helps plan restocking early.',
      })
      .expect(201);
    expect(
      (fbRetailerRes.body as { totalCount: number }).totalCount,
    ).toBeGreaterThanOrEqual(5);

    // 14. Chatbot endpoint (Loyalty rule + Retailer prediction)
    const chatGuestRes = await request(server)
      .post('/api/chatbot/message')
      .send({ message: 'How do loyalty coins work?' })
      .expect(201);
    expect((chatGuestRes.body as { reply: string }).reply).toContain('15,000');

    const chatRetailerRes = await request(server)
      .post('/api/chatbot/message')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ message: 'What is my order prediction for next month?' })
      .expect(201);
    expect((chatRetailerRes.body as { reply: string }).reply).toContain(
      'Next Month Forecast',
    );

    // 15. Discovery Extensions: Locations, Product Comparison, Photo/Reverse Search Adapter & Saved/Searches
    const locRes = await request(server).get('/api/locations').expect(200);
    expect((locRes.body as { locations: Array<{ pincode: string }> }).locations.some((l) => l.pincode === '560038')).toBe(true);

    const compareRes = await request(server)
      .get('/api/products/compare?search=Rice&sort=lowest_price')
      .expect(200);
    expect((compareRes.body as { items: Array<{ variantLabel: string }> }).items.length).toBeGreaterThan(0);

    const revRes = await request(server)
      .post('/api/products/reverse-search')
      .send({ hint: 'coffee', region: 'Bangalore City' })
      .expect(201);
    const revBody = revRes.body as { providerConfigured: boolean; candidates: Array<{ name: string }> };
    expect(revBody.providerConfigured).toBe(false);
    expect(revBody.candidates.length).toBeGreaterThan(0);

    await request(server)
      .post(`/api/saved/${newProduct.id}`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(201);
    await request(server)
      .post('/api/saved/recent-searches')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ query: 'Jaggery', category: 'Grocery', region: 'Bangalore City' })
      .expect(201);
    const savedOverviewRes = await request(server)
      .get('/api/saved')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);
    expect((savedOverviewRes.body as { savedProducts: Array<{ productId: string }> }).savedProducts.some((s) => s.productId === newProduct.id)).toBe(true);

    // 16. Brands, Targeted Promotions & Retailer Subscriptions (Annual Plan & Entitlements)
    const brandRes = await request(server)
      .put('/api/brands/mine')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({
        name: 'Nandi Artisan Foods',
        category: 'Grocery',
        description: 'Direct heritage foods',
        contactPhone: '9876500002',
      })
      .expect(200);
    expect((brandRes.body as { name: string }).name).toBe('Nandi Artisan Foods');

    const subUpgrade = await request(server)
      .post('/api/subscriptions/checkout')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({
        planCode: 'premium-annual',
        paymentMethod: 'UPI',
        paymentDetails: { upiId: 'nandi@okicici' },
      })
      .expect(201);
    const subData = subUpgrade.body as {
      subscription: { tier: string; billingPeriod: string; simulatedBilling: boolean };
      invoices: Array<{ status: string }>;
    };
    expect(subData.subscription.tier).toBe('Premium');
    expect(subData.subscription.billingPeriod).toBe('Annual');
    expect(subData.subscription.simulatedBilling).toBe(true);
    expect(subData.invoices[0].status).toBe('SimulatedPaid');

    const promoFuture = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const promoCreate = await request(server)
      .post('/api/promotions')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({
        title: 'Indiranagar Weekend Millet Festival',
        description: 'Special locality launch',
        campaignType: 'StorePromo',
        targetRegion: 'Bangalore City',
        targetLocality: 'Indiranagar',
        budget: 500,
        endsAt: promoFuture,
      })
      .expect(201);
    const promoId = (promoCreate.body as { id: string }).id;
    await request(server)
      .post(`/api/promotions/${promoId}/submit`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .expect(201);
    const eligiblePromos = await request(server)
      .get('/api/promotions/eligible?region=Bangalore%20City&locality=Indiranagar')
      .expect(200);
    expect((eligiblePromos.body as Array<{ id: string }>).some((p) => p.id === promoId)).toBe(true);

    // 17. Neighbourhood Group Deals: Over-capacity block, successful threshold transition & checkout
    const dealsRes = await request(server)
      .get('/api/group-deals?region=Bangalore%20City')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);
    const openDeal = (dealsRes.body as Array<{ id: string; maxQty: number; currentQty: number }>).find(
      (d) => d.maxQty >= 10,
    )!;
    expect(openDeal).toBeDefined();

    await request(server)
      .post(`/api/group-deals/${openDeal.id}/join`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ qty: 50 })
      .expect(409);

    const joinedDeal = await request(server)
      .post(`/api/group-deals/${openDeal.id}/join`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ qty: 2 })
      .expect(201);
    expect((joinedDeal.body as { status: string }).status).toBe('Successful');

    const dealCheckout = await request(server)
      .post(`/api/group-deals/${openDeal.id}/checkout`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({
        paymentMethod: 'UPI',
        paymentDetails: { upiId: 'karthik@okaxis' },
      })
      .expect(201);
    expect((dealCheckout.body as { orderCode: string }).orderCode).toContain('GD-');

    // 18. Phone Callbacks, Phone Order & Delivery Commission / Settlement Ledger
    const cbRes = await request(server)
      .post('/api/orders/callbacks')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ storeId: retailer.user.storeId, notes: 'Call back for urgent jaggery order' })
      .expect(201);

    const phoneOrdRes = await request(server)
      .post('/api/orders/phone-order')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({
        customerPhone: '9876500001',
        mode: 'Delivery',
        address: '100ft Rd Indiranagar Bangalore',
        callbackId: (cbRes.body as { id: string }).id,
        items: [{ productId: newProduct.id, qty: 1 }],
      })
      .expect(201);
    const phoneOrd = phoneOrdRes.body as OrderBody & { orderSource: string; deliveryFee: number };
    expect(phoneOrd.orderSource).toBe('PHONE');
    expect(phoneOrd.deliveryFee).toBe(25);

    await request(server)
      .patch(`/api/orders/${phoneOrd.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Accepted' })
      .expect(200);
    await request(server)
      .patch(`/api/orders/${phoneOrd.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Completed' })
      .expect(200);

    const billingSummary = await request(server)
      .get('/api/retailer/billing/summary')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .expect(200);
    expect((billingSummary.body as { totalCommission: number; netPayableToRetailer: number }).totalCommission).toBeGreaterThan(0);

    await request(server)
      .post(`/api/retailer/billing/refund/${phoneOrd.id}`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .expect(201);

    await request(server)
      .post('/api/retailer/billing/statements/generate')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .expect(201);

    // 20. Customer Invite & Referral Code (Up to 200 Bonus Coins on 1st Completed Order)
    const refValidateRes = await request(server)
      .get('/api/loyalty/referral/validate?code=LOOP-KARTHIK')
      .expect(200);
    const refValidation = refValidateRes.body as {
      valid: boolean;
      code: string;
      referrerName: string | null;
      maxBonusCoins: number;
    };
    expect(refValidation.valid).toBe(true);
    expect(refValidation.code).toBe('LOOP-KARTHIK');
    expect(refValidation.referrerName).toBe('Karthik Subramanian');
    expect(refValidation.maxBonusCoins).toBe(200);

    const karthikBeforeLoyalty = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);
    const karthikBeforePassport = karthikBeforeLoyalty.body as {
      pointsBalance: number;
      referralCode: string;
    };
    expect(karthikBeforePassport.referralCode).toBe('LOOP-KARTHIK');
    const karthikBeforeBalance = karthikBeforePassport.pointsBalance;

    const inviteProdRes = await request(server)
      .post('/api/products')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({
        name: 'Invite Bonus Test Rice',
        category: 'Grocery',
        variant: '5 kg',
        description: 'Dedicated test product for 1st-order referral bonus',
        costPrice: 180,
        price: 250,
        mrp: 280,
        stock: 10,
        lowStockThreshold: 2,
      })
      .expect(201);
    const inviteProd = inviteProdRes.body as ProductBody;

    // Customer B registers using LOOP-KARTHIK -> places ₹250 1st order -> earns 200 bonus + 5 base coins; Karthik earns +50
    const regBRes = await request(server)
      .post('/api/auth/register/customer')
      .send({
        name: 'Ananya Referral',
        phone: '9876599001',
        pincode: '560038',
        locality: 'Indiranagar',
        region: 'Bangalore City',
        pin: '1234',
        referralCode: 'loop-karthik',
      })
      .expect(201);
    const customerB = regBRes.body as LoginBody & { user: { referralCode?: string } };
    expect(customerB.user.referralCode).toMatch(/^LOOP-/);

    const bInitialLoyalty = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customerB.accessToken}`)
      .expect(200);
    const bInitialPassport = bInitialLoyalty.body as {
      pointsBalance: number;
      hasEligibleFirstOrder: boolean;
      receivedReferral: {
        referrerName: string;
        codeUsed: string;
        status: string;
        refereeBonusCoins: number;
      } | null;
    };
    expect(bInitialPassport.pointsBalance).toBe(0);
    expect(bInitialPassport.hasEligibleFirstOrder).toBe(true);
    expect(bInitialPassport.receivedReferral).toEqual({
      referrerName: 'Karthik Subramanian',
      codeUsed: 'LOOP-KARTHIK',
      status: 'Registered',
      refereeBonusCoins: 0,
    });

    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customerB.accessToken}`)
      .send({ productId: inviteProd.id, qty: 1 })
      .expect(201);

    const bFirstCheckout = await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customerB.accessToken}`)
      .send({
        mode: 'Pickup',
        paymentMethod: 'COD',
        idempotencyKey: 'ref-b-first-order',
      })
      .expect(201);
    const bFirstOrder = (bFirstCheckout.body as OrderBody[])[0];

    const bPendingLoyalty = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customerB.accessToken}`)
      .expect(200);
    expect(
      (bPendingLoyalty.body as { receivedReferral: { status: string } | null })
        .receivedReferral?.status,
    ).toBe('PendingOrder');

    await request(server)
      .patch(`/api/orders/${bFirstOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Accepted' })
      .expect(200);
    await request(server)
      .patch(`/api/orders/${bFirstOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Completed' })
      .expect(200);

    const bAfterLoyalty = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customerB.accessToken}`)
      .expect(200);
    const bAfterPassport = bAfterLoyalty.body as {
      pointsBalance: number;
      hasEligibleFirstOrder: boolean;
      receivedReferral: { status: string; refereeBonusCoins: number } | null;
    };
    expect(bAfterPassport.pointsBalance).toBe(205); // 200 invite bonus + floor(250 / 50)
    expect(bAfterPassport.hasEligibleFirstOrder).toBe(false);
    expect(bAfterPassport.receivedReferral?.status).toBe('Awarded');
    expect(bAfterPassport.receivedReferral?.refereeBonusCoins).toBe(200);

    const karthikMidLoyalty = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);
    const karthikMidPassport = karthikMidLoyalty.body as {
      pointsBalance: number;
      invitedReferrals: Array<{
        refereeName: string;
        codeUsed: string;
        status: string;
        refereeBonusCoins: number;
        referrerBonusCoins: number;
      }>;
    };
    expect(karthikMidPassport.pointsBalance).toBe(karthikBeforeBalance + 50);
    expect(
      karthikMidPassport.invitedReferrals.some(
        (r) =>
          r.refereeName === 'Ananya Referral' &&
          r.codeUsed === 'LOOP-KARTHIK' &&
          r.status === 'Awarded' &&
          r.refereeBonusCoins === 200 &&
          r.referrerBonusCoins === 50,
      ),
    ).toBe(true);

    // 2nd order attempt with referral code must be rejected (409)
    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customerB.accessToken}`)
      .send({ productId: inviteProd.id, qty: 1 })
      .expect(201);
    await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customerB.accessToken}`)
      .send({
        mode: 'Pickup',
        paymentMethod: 'COD',
        referralCode: 'LOOP-MEENA',
        idempotencyKey: 'ref-b-second-order-blocked',
      })
      .expect(409);

    // Customer C registers without code -> self-referral blocked -> binds LOOP-KARTHIK -> cancels -> reverts to Registered -> retries & awarded
    const regCRes = await request(server)
      .post('/api/auth/register/customer')
      .send({
        name: 'Rohan Retry',
        phone: '9876599002',
        pincode: '560038',
        locality: 'Indiranagar',
        region: 'Bangalore City',
        pin: '1234',
      })
      .expect(201);
    const customerC = regCRes.body as LoginBody & { user: { referralCode?: string } };
    expect(customerC.user.referralCode).toBeDefined();

    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customerC.accessToken}`)
      .send({ productId: inviteProd.id, qty: 1 })
      .expect(201);

    const selfRefRes = await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customerC.accessToken}`)
      .send({
        mode: 'Pickup',
        paymentMethod: 'COD',
        referralCode: customerC.user.referralCode,
        idempotencyKey: 'ref-c-self-blocked',
      });
    expect([400, 409]).toContain(selfRefRes.status);

    const cCancelCheckout = await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customerC.accessToken}`)
      .send({
        mode: 'Pickup',
        paymentMethod: 'COD',
        referralCode: 'LOOP-KARTHIK',
        idempotencyKey: 'ref-c-cancel-first',
      })
      .expect(201);
    const cCancelledOrder = (cCancelCheckout.body as OrderBody[])[0];

    await request(server)
      .patch(`/api/orders/${cCancelledOrder.id}/status`)
      .set('Authorization', `Bearer ${customerC.accessToken}`)
      .send({ status: 'Cancelled' })
      .expect(200);

    const cAfterCancelLoyalty = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customerC.accessToken}`)
      .expect(200);
    const cAfterCancelPassport = cAfterCancelLoyalty.body as {
      hasEligibleFirstOrder: boolean;
      receivedReferral: { status: string; codeUsed: string } | null;
    };
    expect(cAfterCancelPassport.hasEligibleFirstOrder).toBe(true);
    expect(cAfterCancelPassport.receivedReferral?.codeUsed).toBe('LOOP-KARTHIK');
    expect(cAfterCancelPassport.receivedReferral?.status).toBe('Registered');

    await request(server)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customerC.accessToken}`)
      .send({ productId: inviteProd.id, qty: 1 })
      .expect(201);

    const cRetryCheckout = await request(server)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customerC.accessToken}`)
      .send({
        mode: 'Pickup',
        paymentMethod: 'COD',
        idempotencyKey: 'ref-c-retry-success',
      })
      .expect(201);
    const cRetryOrder = (cRetryCheckout.body as OrderBody[])[0];

    await request(server)
      .patch(`/api/orders/${cRetryOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Accepted' })
      .expect(200);
    await request(server)
      .patch(`/api/orders/${cRetryOrder.id}/status`)
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .send({ status: 'Completed' })
      .expect(200);

    const cFinalLoyalty = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customerC.accessToken}`)
      .expect(200);
    const cFinalPassport = cFinalLoyalty.body as {
      pointsBalance: number;
      receivedReferral: { status: string } | null;
    };
    expect(cFinalPassport.pointsBalance).toBe(205);
    expect(cFinalPassport.receivedReferral?.status).toBe('Awarded');

    const karthikFinalLoyalty = await request(server)
      .get('/api/loyalty')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);
    expect(
      (karthikFinalLoyalty.body as { pointsBalance: number }).pointsBalance,
    ).toBe(karthikBeforeBalance + 100);

    // 19. Reset Demo Data restores clean seed
    const resetRes = await request(server).post('/api/demo/reset').expect(201);
    expect((resetRes.body as { stores: number; products: number }).stores).toBe(10);
    expect((resetRes.body as { stores: number; products: number }).products).toBe(21);

    // 20. Indian-Only Multi-Language Chatbot (Accepts 11 Indian languages, rejects non-Indian)
    const chatKnRes = await request(server)
      .post('/api/chatbot/message')
      .send({ message: 'ಲಾಯಲ್ಟಿ ನಾಣ್ಯ ನಿಯಮ', language: 'kn' })
      .expect(201);
    const chatKnBody = chatKnRes.body as { reply: string };
    expect(chatKnBody.reply).toContain('ಲಾಯಲ್ಟಿ ನಾಣ್ಯ');
    expect(chatKnBody.reply).toContain('10');

    const chatHiProductRes = await request(server)
      .post('/api/chatbot/message')
      .send({ message: 'कॉफी स्टॉक खोजें', language: 'hi' })
      .expect(201);
    const chatHiBody = chatHiProductRes.body as {
      reply: string;
      matchedProducts: Array<{ id: string; name: string }>;
    };
    expect(chatHiBody.matchedProducts.length).toBeGreaterThan(0);

    await request(server)
      .post('/api/chatbot/message')
      .send({ message: 'Hello', language: 'fr' })
      .expect(400);

    // 21. Chat-driven Indian language switching + non-Indian language notice
    const chatSwitchHiRes = await request(server)
      .post('/api/chatbot/message')
      .send({ message: 'change the languageto hindi' })
      .expect(201);
    const chatSwitchHiBody = chatSwitchHiRes.body as {
      reply: string;
      switchLanguage?: string;
    };
    expect(chatSwitchHiBody.switchLanguage).toBe('hi');
    expect(chatSwitchHiBody.reply).toContain('हिन्दी');

    const chatForeignRes = await request(server)
      .post('/api/chatbot/message')
      .send({ message: 'change language to french', language: 'en-IN' })
      .expect(201);
    const chatForeignBody = chatForeignRes.body as {
      reply: string;
      switchLanguage?: string;
    };
    expect(chatForeignBody.switchLanguage).toBeUndefined();
    expect(chatForeignBody.reply).toContain('Indian languages only');

    // 22. Multi-Year (1/2/3-Yr) Shop Owner Plans, Sign Up Plan & Developer Console RBAC
    const plansRes = await request(server).get('/api/subscriptions/plans').expect(200);
    const plansList = plansRes.body as Array<{
      code: string;
      billingPeriod: string;
      durationYears: number;
      discountPercent: number;
    }>;
    expect(plansList.length).toBeGreaterThanOrEqual(9);
    const plan2Yr = plansList.find((p) => p.code === 'standard-2yr');
    const plan3Yr = plansList.find((p) => p.code === 'premium-3yr');
    expect(plan2Yr?.billingPeriod).toBe('2-Year');
    expect(plan2Yr?.durationYears).toBe(2);
    expect(plan2Yr?.discountPercent).toBe(15);
    expect(plan3Yr?.billingPeriod).toBe('3-Year');
    expect(plan3Yr?.durationYears).toBe(3);
    expect(plan3Yr?.discountPercent).toBe(25);

    const newShop2YrRes = await request(server)
      .post('/api/auth/register/retailer')
      .send({
        name: 'Shankar Hegde',
        phone: '9876599901',
        pincode: '560011',
        locality: 'Jayanagar, Bangalore City',
        region: 'Bangalore City',
        pin: '4321',
        storeName: 'Jayanagar Organic Emporium',
        storeCategory: 'Grocery',
        planCode: 'standard-2yr',
        paymentMethod: 'UPI',
        paymentDetails: { upiId: 'shankar@okicici' },
      })
      .expect(201);
    const newShopToken = (newShop2YrRes.body as LoginBody).accessToken;

    const newShopSubRes = await request(server)
      .get('/api/subscriptions/mine')
      .set('Authorization', `Bearer ${newShopToken}`)
      .expect(200);
    const newShopSubBody = newShopSubRes.body as {
      subscription: { billingPeriod: string; durationYears: number; planCode: string };
      invoices: Array<{ amount: number; status: string }>;
    };
    expect(newShopSubBody.subscription.planCode).toBe('standard-2yr');
    expect(newShopSubBody.subscription.billingPeriod).toBe('2-Year');
    expect(newShopSubBody.subscription.durationYears).toBe(2);
    expect(newShopSubBody.invoices[0]?.amount).toBe(5083);
    expect(newShopSubBody.invoices[0]?.status).toBe('SimulatedPaid');

    // Developer RBAC: customer and retailer blocked (403); demo developer allowed (200)
    await request(server)
      .get('/api/subscriptions/developer/overview')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(403);
    await request(server)
      .get('/api/subscriptions/developer/overview')
      .set('Authorization', `Bearer ${retailer.accessToken}`)
      .expect(403);

    const devDemoRes = await request(server)
      .post('/api/auth/demo/developer')
      .send({})
      .expect(201);
    const devAuth = devDemoRes.body as LoginBody;
    expect(devAuth.user.role).toBe('developer');

    const devOverviewRes = await request(server)
      .get('/api/subscriptions/developer/overview')
      .set('Authorization', `Bearer ${devAuth.accessToken}`)
      .expect(200);
    const devOverview = devOverviewRes.body as {
      summary: { totalStores: number; multiYearStores: number; annualRevenueTotal: number };
      stores: Array<{ storeId: string; storeName: string; planCode: string }>;
    };
    expect(devOverview.summary.totalStores).toBeGreaterThanOrEqual(11);
    expect(devOverview.summary.multiYearStores).toBeGreaterThanOrEqual(3);

    const jayanagarStore = devOverview.stores.find(
      (s) => s.storeName === 'Jayanagar Organic Emporium',
    );
    expect(jayanagarStore).toBeDefined();
    if (!jayanagarStore) {
      throw new Error('Expected Jayanagar Organic Emporium in developer overview');
    }

    const assign3YrRes = await request(server)
      .post(`/api/subscriptions/developer/stores/${jayanagarStore.storeId}/assign`)
      .set('Authorization', `Bearer ${devAuth.accessToken}`)
      .send({ planCode: 'premium-3yr', notes: 'Upgraded to 3-Year Partner License' })
      .expect(201);
    const updatedStore = (
      assign3YrRes.body as {
        stores: Array<{
          storeId: string;
          planCode: string;
          durationYears: number;
          billingPeriod: string;
        }>;
      }
    ).stores.find((s) => s.storeId === jayanagarStore.storeId);
    expect(updatedStore?.planCode).toBe('premium-3yr');
    expect(updatedStore?.durationYears).toBe(3);
    expect(updatedStore?.billingPeriod).toBe('3-Year');

    await request(server)
      .patch(`/api/subscriptions/developer/stores/${jayanagarStore.storeId}/status`)
      .set('Authorization', `Bearer ${devAuth.accessToken}`)
      .send({ status: 'Cancelled', autoRenew: false, notes: 'Simulated pause check' })
      .expect(200);
  }, 60000);
});
