---
title: "Improving AI Agent Accuracy with AWS Context"
date: 2026-12-14 19:00:00 +0000
categories: [Builds]
tags: [AWS, AWS Context, Amazon Bedrock AgentCore, AWS Glue, MCP, Claude Code, Agentic AI, Generative AI]
description: "A hands-on video on AWS Context. I build one on AWS's sample store, add a one-page revenue definition, and the agent's evaluation score goes from 60% to 100%."
image:
  path: /assets/img/headers/aws-context.webp
  lqip: data:image/webp;base64,UklGRlQAAABXRUJQVlA4IEgAAACwAwCdASoUAAsAPrVInkmnJCKhMAgA4BaJaQAAW+gLC63oEmIUAAD++FLU3Jedl5+pEWSKX5i/xNGsj62gVqBFDUovD0hAAAA=
  alt: "AWS Context, agents connected to one shared graph"
---

Ask an agent for your revenue and it can write valid SQL and still give you the wrong number, because nobody wrote down what revenue means. AWS Context gives agents that missing business knowledge as one shared graph, which any agent can query over MCP.

{% include embed/youtube.html id='o9-Z-3CxnTM' %}

<!--more-->

## What the video covers

The first part explains what AWS Context is, how it builds a graph from your tables and documents, and how it answers a question. Then I build one on AWS's sample store and ask it for revenue.

With no definition in the context, the agent chose payments minus refunds, about $1.5 million. I added a one-page definition that counts only processed or delivered orders, and the answer became about $775,000. An evaluation of five questions went from 60% to 100% on correctness. At the end, Claude Code asks the same question over MCP and gets the same answer.

## Cost and availability

Building the graph is free for AWS Glue tables. Documents cost $5 per GB-month to store, and agent work, such as building a graph from documents, retrieval and search, costs $0.04 per agent unit. You get 3,750 free agent units once, in your first 30 days. Evaluations are billed separately, by AgentCore. Delete the sample when you're done, because its resources are billed until you do.

AWS Context became generally available on 1 December 2026 in US East (N. Virginia), US West (Oregon) and Europe (Ireland). Ontologies and the console chat agent are still in preview.

- [What is AWS Context?](https://docs.aws.amazon.com/context/latest/userguide/what-is-service.html){:target="_blank"}
- [AWS Context pricing](https://aws.amazon.com/data/context/pricing/){:target="_blank"}

Use AWS Context when more than one agent answers questions over the same data and the definitions only live in people's heads. Start with the sample, write down the metric your team argues about most, and run an evaluation before and after.
