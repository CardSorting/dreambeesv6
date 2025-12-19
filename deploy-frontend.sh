#!/bin/bash
set -e

PROJECT_ID="eggplays"
REGION="us-central1"
SERVICE_NAME="dreambees-frontend"

echo "Deploying Frontend to Project: $PROJECT_ID"
echo "Region: $REGION"
echo "Service: $SERVICE_NAME"

gcloud run deploy $SERVICE_NAME \
  --source . \
  --project $PROJECT_ID \
  --region $REGION \
  --allow-unauthenticated \
  --port 8080

echo "Frontend Deployment complete!"
