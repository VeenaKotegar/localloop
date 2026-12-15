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

    // Redeem 25-coin (₹25) reward
    const firstReward = passport.rewards.find((r) => r.pointsCost === 25)!;
    const redeemRes = await request(server)
      .post('/api/loyalty/redeem')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ rewardId: firstReward.id })
      .expect(201);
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

    // 10. Payment validation, Loyalty Coin discount (1 Coin = ₹1), and Cancel refund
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
    expect(coinOrder.discountAmount).toBe(10);
    expect(coinOrder.total).toBe(120); // 130 - 10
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

    // 15. Reset Demo Data restores clean seed
    const resetRes = await request(server).post('/api/demo/reset').expect(201);
    expect((resetRes.body as { stores: number; products: number }).stores).toBe(10);
    expect((resetRes.body as { stores: number; products: number }).products).toBe(21);
  }, 30000);
});
