import { BadRequestException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { PaymentMethod, PaymentStatus } from '../common/types';
import type { PaymentDetailsDto } from './orders.dto';

export function validateAndAuthorizePayment(
  method: PaymentMethod,
  details?: PaymentDetailsDto,
): { paymentStatus: PaymentStatus; paymentReference: string | null } {
  const refSuffix = randomBytes(3).toString('hex').toUpperCase();
  if (method === 'COD') {
    return { paymentStatus: 'Pending', paymentReference: null };
  }
  if (method === 'UPI') {
    const upi = details?.upiId?.trim() ?? '';
    if (!/^[\w.-]+@[\w.-]+$/.test(upi)) {
      throw new BadRequestException(
        'Please enter a valid UPI ID (e.g. name@upi) for UPI payment',
      );
    }
    return { paymentStatus: 'Paid', paymentReference: `PAY-UPI-${refSuffix}` };
  }
  const last4 = details?.cardLast4?.trim() ?? '';
  const expiry = details?.expiry?.trim() ?? '';
  if (!/^[0-9]{4}$/.test(last4) || !/^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(expiry)) {
    throw new BadRequestException(
      `Please provide valid ${method} details (last 4 digits and MM/YY expiry)`,
    );
  }
  const prefix = method === 'Credit Card' ? 'PAY-CC' : 'PAY-DC';
  return { paymentStatus: 'Paid', paymentReference: `${prefix}-${refSuffix}` };
}
