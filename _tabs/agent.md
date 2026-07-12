---
layout: page
icon: fas fa-robot
order: 0
title: Agent
---

<link rel="stylesheet" href="/assets/landing/css/terminal.css">

<div class="agent-page">

<p>An AI trained on this site. It reads every post here, so instead of scrolling the archive you can just ask. The answers come from what I actually wrote, citations included.</p>

<div class="terminal">
    <div class="terminal-header">
        <span class="terminal-button red"></span>
        <span class="terminal-button yellow"></span>
        <span class="terminal-button green"></span>
        <span class="terminal-title">digitalden-agent</span>
    </div>
    <div class="terminal-body" id="terminal-body">
        <div class="terminal-line system">Welcome to digitalden-agent v1.0 · powered by Amazon Bedrock + S3 Vectors</div>
        <div class="terminal-line system">Ask me anything about the builds on this site, or enter a command below.</div>
        <div class="terminal-line system">whoami &middot; latest &middot; stats &middot; help</div>
        <div class="terminal-line system">---</div>
        <div class="terminal-input-line">
            <span class="prompt">$ </span>
            <input type="text" class="terminal-input" id="terminal-input" placeholder="Ask me something..." enterkeyhint="send" autocomplete="off">
            <button class="terminal-send" aria-label="Send"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg></button>
        </div>
    </div>
</div>

<div class="suggestions">
    <h4>Suggested Questions</h4>
    <ul></ul>
</div>

</div>

<script>
window.SITE_DATA = {
    recentPosts: [
        {% for post in site.posts limit:5 %}
        { title: {{ post.title | jsonify }}, url: {{ post.url | jsonify }} }{% unless forloop.last %},{% endunless %}
        {% endfor %}
    ],
    totalPosts: {{ site.posts | size }},
    totalCategories: {{ site.categories | size }},
    totalWords: {% assign words = 0 %}{% for post in site.posts %}{% assign w = post.content | number_of_words %}{% assign words = words | plus: w %}{% endfor %}{{ words }},
    writingSince: {{ site.posts.last.date | date: "%b %Y" | jsonify }},
    lastUpdated: {{ site.posts.first.date | date: "%-d %b %Y" | jsonify }}
};
</script>
<script src="/assets/landing/js/terminal.js"></script>