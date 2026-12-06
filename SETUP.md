# Setting up AWS for Atom

You do these steps yourself in the AWS console. They take about 20 minutes. Nothing here costs money until Atom starts answering, and the budget alarm in step 2 emails you long before the bill gets big.

## 1. Create or sign in to your AWS account

1. Go to aws.amazon.com and choose **Create an AWS account** (or sign in).
2. With an Indian address, your account is run by AISPL (Amazon Internet Services Pvt. Ltd.). You're billed in rupees with GST, and you pay each month's bill yourself in the Billing console.
3. New accounts get up to $200 of credit for 6 months on the Free plan, and AWS lists Bedrock as available on that plan. After signing up, check **Billing and Cost Management → Credits** to see whether your credit covers Bedrock usage.
4. Turn on MFA for the root user: click your name (top right) → **Security credentials** → **Assign MFA device**.

## 2. Set a budget alarm first

1. Open **Billing and Cost Management → Budgets → Create budget**.
2. Pick **Use a template** → **Monthly cost budget**.
3. Set the amount to **5 USD** (or about ₹500 if it asks in rupees).
4. Add your email. AWS emails you at 85% and 100% of the amount, and when the forecast says you'll go over.
5. Choose **Create budget**. Budget emails are free.

A budget only warns you. It doesn't stop spending. Atom's own limits (passcode and 10 messages a minute per person) do that part.

## 3. Switch to the Mumbai Region

In the top-right Region menu, choose **Asia Pacific (Mumbai) ap-south-1**. Ergo isn't hosted inside Mumbai, but Mumbai can send requests to it through the **Global** profile `global.amazon.ergo-1.0`, which costs $1 per million input tokens and $3 per million output tokens.

## 4. Check that you can use Ergo

1. Open **Amazon Bedrock** (search for it at the top).
2. Go to **Model catalog**, find **Amazon Ergo-1.0**, and open it in the **Playground**.
3. Type "hello". If it answers, you're ready. If the console asks you to request model access, request it there.

Ergo is Amazon's own model, so it shouldn't hit the AWS Marketplace payment block that some Indian accounts get with other companies' models. If you ever see `INVALID_PAYMENT_INSTRUMENT`, add or verify a payment method in Billing.

## 5. Create a policy that only allows Ergo

1. Copy your 12-digit account ID from the menu under your name (top right).
2. Open `deploy/iam-policy.json` from this repo and replace all three `ACCOUNT_ID` with your account ID.
3. Open **IAM → Policies → Create policy → JSON**, paste the edited file, then **Next**.
4. Name it `atom-ergo-invoke` and choose **Create policy**.

This policy lets the key call Ergo from Mumbai and nothing else: no other models, no S3, no billing, no other AWS services.

## 6. Create the Bedrock API key

1. In **Amazon Bedrock**, open **API keys → Long-term API keys → Generate long-term API keys**.
2. Set the expiry to **30 or 90 days**. You'll make a new key when it runs out.
3. Choose **Generate** and copy the key now. AWS shows it only once.
4. AWS creates an IAM user for the key (its name starts with `BedrockAPIKey`) and gives it the broad `AmazonBedrockLimitedAccess` policy. Tighten that:
   1. Open **IAM → Users** and open that user.
   2. Under **Permissions**, remove `AmazonBedrockLimitedAccess`.
   3. Choose **Add permissions → Attach policies directly**, tick `atom-ergo-invoke`, and save.

Never paste the key into a chat, a GitHub file or a screenshot. If it leaks, delete it on the same API keys page.

## 7. Run Atom on your laptop

You need Node.js 22.9 or newer.

```bash
cd atom-ergo
cp .env.example .env
```

Open `.env`, paste your key after `BEDROCK_API_KEY=`, and save. Then:

```bash
npm run check
```

You should see Ergo say hello, with the tokens used and the cost (a tiny fraction of a rupee). If it fails, the error message says what to fix. Then start Atom:

```bash
npm start
```

Open http://localhost:8787 and chat. Each reply shows its cost in dollars.

## 8. Put Atom online (optional, free)

Atom runs on Cloudflare Workers' free plan, the same account as your other sites.

```bash
npx wrangler login
npx wrangler secret put BEDROCK_API_KEY
npx wrangler secret put ATOM_PASSCODE
npx wrangler deploy
```

Wrangler prints Atom's address, something like `https://atom-ergo.<your-subdomain>.workers.dev`. Always set `ATOM_PASSCODE` before deploying, or anyone who finds the link can spend your AWS credit.

## Troubleshooting

| Message | What to do |
|---|---|
| AWS did not accept the Bedrock API key | The key is wrong or expired. Make a new one (step 6). |
| AWS refused access to Ergo | Check the policy is attached and that `ACCOUNT_ID` was replaced. Check `AWS_REGION=ap-south-1`. |
| Bedrock could not find the Ergo model | Check `ERGO_MODEL_ID=global.amazon.ergo-1.0`. |
| Ergo is busy or your quota is used up | Wait a minute. New accounts start with low limits. |
| no valid payment method | Add or verify a payment method in Billing. |

If Mumbai ever gives errors, set `AWS_REGION=us-west-2` and use the US profile `us.amazon.ergo-1.0`. It costs 10% more and is a little slower from India, and the IAM policy's Region and profile ARNs must change to match.
