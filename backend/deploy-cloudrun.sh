#!/bin/bash
set -e

PROJECT_ID="eggplays"
REGION="us-central1"
SERVICE_NAME="dreambees-backend"

echo "Deploying to Project: $PROJECT_ID"
echo "Region: $REGION"
echo "Service: $SERVICE_NAME"

gcloud run deploy $SERVICE_NAME \
  --source . \
  --project $PROJECT_ID \
  --region $REGION \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production \
  --set-env-vars API_KEY="AIzaSyCgzEah7KF0qHk2WqWgAn-SD1bC7UOOOJY" \
  --set-env-vars FRONTEND_URL="https://dreambees-frontend-142624787797.us-central1.run.app" \
  --set-env-vars B2_ENDPOINT="https://s3.us-east-005.backblazeb2.com" \
  --set-env-vars B2_REGION="us-east-005" \
  --set-env-vars B2_BUCKET="printeregg" \
  --set-env-vars B2_KEY_ID="005b2784557c8a40000000036" \
  --set-env-vars B2_APP_KEY="K005kQ6p48ryVtSF3hIb3woCJ5CbbW8" \
  --set-env-vars B2_APP_KEY="K005kQ6p48ryVtSF3hIb3woCJ5CbbW8" \
  --set-env-vars B2_PUBLIC_URL="https://f005.backblazeb2.com/file/printeregg" \
  --set-env-vars STRIPE_PRICE_BASIC_MONTHLY="price_1SKm8nIA2zQnWbn5l1qHqnb1" \
  --set-env-vars STRIPE_PRICE_PREMIUM_MONTHLY="price_1SKm8oIA2zQnWbn5iZEnHcuK" \
  --set-env-vars STRIPE_PRICE_PRO_MONTHLY="price_1SKm8oIA2zQnWbn59GzT1fvk"
  # Note: Add STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET via Cloud Console or Secrets Manager for security


echo "Deployment complete!"
