#!/bin/bash
# Verify suggestion pool questions against the live digitalden-agent Lambda.
# Each question runs cold (no session), mirroring how chips fire.

QUESTIONS=(
  "What has Deniz been building lately?"
  "How did Deniz's domain get hijacked through a dangling DNS?"
  "How did Deniz compare Vertex AI Search and RAG Engine?"
  "How does Deniz run one site across two clouds?"
  "How does Deniz host video without YouTube or Vimeo?"
  "How does Deniz protect his API Gateway endpoints from abuse?"
  "How did Deniz translate a TED talk into Turkish with AWS?"
  "How does Deniz keep his AWS costs down?"
  "How does Deniz deploy his Jekyll sites to AWS?"
  "What does Deniz teach on the QA Learning Platform?"
  "How did Deniz extract a recipe from a YouTube video?"
  "How does Deniz's serverless weather pipeline work?"
  "Who is Deniz?"
)

for q in "${QUESTIONS[@]}"; do
  echo "============================================================"
  echo "Q: $q"
  echo "------------------------------------------------------------"
  payload=$(python3 -c "import json,sys; print(json.dumps({'body': json.dumps({'q': sys.argv[1]})}))" "$q")
  aws lambda invoke \
    --function-name digitalden-agent \
    --payload "$payload" \
    --cli-binary-format raw-in-base64-out \
    --region eu-west-2 \
    /tmp/pool_test.json > /dev/null
  python3 -c "
import json
with open('/tmp/pool_test.json') as f:
    outer = json.load(f)
data = json.loads(outer['body'])
print(data['answer'][:400])
print()
cits = data.get('citations') or []
print(f'citations: {len(cits)}')
for c in cits:
    print(f\"  - {c['title']}\")
"
  echo ""
  sleep 2
done
