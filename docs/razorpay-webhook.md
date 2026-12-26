# Razorpay webhook

Razorpay tells the backend directly when a payment is captured. If a customer
pays and closes the page, their order or wallet top-up is still recorded.

## Set it up once

1. Make up a long random secret (a password manager can generate one). Do not
   reuse the Razorpay key secret, and do not share it in chat or commit it.
2. **Render** → milquu-backend → Environment → add `RAZORPAY_WEBHOOK_SECRET`
   with that value, then save. Render redeploys.
3. **Razorpay Dashboard**, in Live mode → Account & Settings → Webhooks → Add:
   - URL: `https://milquu-backend.onrender.com/api/payment/webhook`
   - Secret: the same value
   - Active events: only `payment.captured`
4. In Razorpay's payment capture settings, check that payments are captured
   automatically. A payment that is only authorised sends no event.

## Check it

After the next payment, Razorpay's webhook page should show a 200 response.

| Response | Meaning |
| --- | --- |
| 200 | Received |
| 400 | The two secrets are different |
| 503 | `RAZORPAY_WEBHOOK_SECRET` or the Razorpay keys are missing on Render |
| 500 | A temporary failure; Razorpay sends it again |

## Payments that cannot be matched

These appear in Admin → Settings → Audit log as `payment.unmatched`, with the
payment ID. Find it in Razorpay, then contact or refund the customer.

A top-up recorded this way adds the money only. The customer still has to press
Start Subscription again; their balance is used.
