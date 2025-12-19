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
  --port 8080 \
  --build-arg VITE_API_URL="https://dreambees-backend-142624787797.us-central1.run.app/api"

echo "Frontend Deployment complete!"
