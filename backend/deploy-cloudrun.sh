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
  --set-env-vars NODE_ENV=production

echo "Deployment complete!"
