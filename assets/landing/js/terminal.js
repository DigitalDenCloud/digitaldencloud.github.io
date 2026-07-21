// Terminal Script for Agent Section
// Backend: AWS Lambda proxy to Bedrock Knowledge Base (RetrieveAndGenerate, S3 Vectors)

const API_ENDPOINT = 'https://aovek6i439.execute-api.eu-west-2.amazonaws.com';
const MAX_QUESTION_LENGTH = 500;

// Session ID comes from the backend on the first answer.
// RetrieveAndGenerate creates the session server side, we just carry the ID.
let sessionId = null;

// Only one question may be in flight at a time. Clicks and enters
// while waiting are ignored, otherwise answers can render under the
// wrong question when responses return out of order.
let busy = false;

// Pool of verified questions. Three are shown per load, the first slot
// fixed to the freshest question, and a clicked chip is replaced from
// this pool. Every question must be tested against the live endpoint
// before it earns a slot, and must carry the name since chips fire on
// cold sessions where pronouns have nothing to resolve against.
const QUESTION_POOL = [
    'How did Deniz\'s domain get hijacked through a dangling DNS?',
    'How did Deniz compare Vertex AI Search and RAG Engine?',
    'How does Deniz run one site across two clouds?',
    'How does Deniz host video without YouTube or Vimeo?',
    'How does Deniz protect his API Gateway endpoints from abuse?',
    'How did Deniz translate a TED talk into Turkish with AWS?',
    'How does Deniz keep his AWS costs down?',
    'How does Deniz deploy his Jekyll sites to AWS?',
    'What does Deniz teach on the QA Learning Platform?',
    'How did Deniz extract a recipe from a YouTube video?',
    'How does Deniz\'s serverless weather pipeline work?',
    'Who is Deniz?'
];

function initTerminal() {
    const terminalInput = document.getElementById('terminal-input');
    if (terminalInput) {
        terminalInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter' && this.value.trim()) {
                const command = this.value.trim();
                this.value = '';
                processCommand(command);
            }
        });
    }
    wireSendButton(document);
    renderSuggestions();

    // Arrival behaviour. A ?q= deep link fires as the first question,
    // otherwise the prompt is focused so the cursor blinks immediately.
    // On the landing page this waits for the About modal to open.
    const params = new URLSearchParams(window.location.search);
    const deepQ = params.get('q');

    const arrive = function() {
        if (deepQ && deepQ.trim()) {
            processCommand(deepQ.trim().slice(0, MAX_QUESTION_LENGTH));
        } else {
            // Dimension reveals the modal over ~325ms. Focusing a
            // hidden input is silently ignored, so wait it out.
            setTimeout(function() {
                const input = document.getElementById('terminal-input');
                if (input) input.focus();
            }, 450);
        }
    };

    if (!document.getElementById('particles-js')) {
        // Agent page. The terminal is the page.
        arrive();
    } else {
        // Landing page. Wait for the About modal.
        let done = false;
        const onAbout = function() {
            if (!done && window.location.hash === '#about') {
                done = true;
                arrive();
            }
        };
        window.addEventListener('hashchange', onAbout);
        onAbout();
    }
}

document.addEventListener('DOMContentLoaded', initTerminal);

// Called by the suggested question buttons
function askQuestion(question) {
    const terminalInput = document.getElementById('terminal-input');
    if (terminalInput) {
        terminalInput.value = '';
    }
    processCommand(question);
}

// Questions already clicked this session never reappear
const usedQuestions = new Set();

function renderSuggestions() {
    const list = document.querySelector('.suggestions ul');
    if (!list) return;
    list.innerHTML = '';
    const fixed = 'What has Deniz been building lately?';
    const rest = [...QUESTION_POOL].sort(() => Math.random() - 0.5).slice(0, 2);
    [fixed, ...rest].forEach(function(q) {
        list.appendChild(makeSuggestion(q));
    });
}

function displayedQuestions() {
    return [...document.querySelectorAll('.suggestions li')].map(function(li) {
        return li.textContent;
    });
}

function makeSuggestion(q) {
    const li = document.createElement('li');
    li.textContent = q;
    li.addEventListener('click', function() {
        if (busy) return;
        usedQuestions.add(q);
        const shown = displayedQuestions().filter(function(t) { return t !== q; });
        const candidates = QUESTION_POOL.filter(function(p) {
            return !usedQuestions.has(p) && shown.indexOf(p) === -1;
        });
        if (candidates.length > 0) {
            const next = candidates[Math.floor(Math.random() * candidates.length)];
            li.replaceWith(makeSuggestion(next));
        } else {
            li.remove();
        }
        askQuestion(q);
    });
    return li;
}

function wireSendButton(scope) {
    const sendBtn = (scope || document).querySelector('.terminal-send');
    if (!sendBtn) return;
    sendBtn.addEventListener('click', function() {
        const input = document.getElementById('terminal-input');
        if (input && input.value.trim()) {
            const command = input.value.trim();
            input.value = '';
            processCommand(command);
        }
    });
}

async function processCommand(command) {
    if (busy) return;

    const inputLine = document.querySelector('.terminal-input-line');
    if (inputLine) inputLine.remove();

    addLine(`$ ${command}`, 'command');

    if (command.toLowerCase() === 'help') {
        showHelp();
        addInputLine();
        return;
    }

    if (command.toLowerCase() === 'clear') {
        clearTerminal();
        addInputLine();
        return;
    }

    if (command.toLowerCase() === 'whoami') {
        showWhoami();
        addInputLine();
        return;
    }

    if (command.toLowerCase() === 'latest') {
        showLatest();
        addInputLine();
        return;
    }

    if (command.toLowerCase() === 'stats') {
        showStats();
        addInputLine();
        return;
    }

    if (command.length > MAX_QUESTION_LENGTH) {
        addLine('Error: Question too long. Keep it under 500 characters.', 'error');
        addInputLine();
        return;
    }

    busy = true;
    const loadingLine = addLine('Working', 'system loading');

    try {
        const payload = { q: command };
        if (sessionId) {
            payload.sessionId = sessionId;
        }

        const response = await fetch(API_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload)
        });

        loadingLine.remove();

        if (response.status === 429) {
            addLine('Error: Too many requests. Wait a moment and try again.', 'error');
            busy = false;
            addInputLine();
            scrollToBottom();
            return;
        }

        const data = await response.json();

        if (response.ok && data.answer) {
            if (data.sessionId) {
                sessionId = data.sessionId;
            }
            addLine(data.answer, 'response');
            renderReferences(data.citations);
        } else if (data.error) {
            addLine(`Error: ${data.error}`, 'error');
        } else {
            addLine('Error: The agent hiccuped. Ask again.', 'error');
        }

    } catch (error) {
        loadingLine.remove();
        addLine('Error: Could not connect to the agent. Please try again.', 'error');
    }

    busy = false;
    addInputLine();
    scrollToBottom();
}

function renderReferences(references) {
    if (!references || references.length === 0) return;

    const terminalBody = document.getElementById('terminal-body');
    const line = document.createElement('div');
    line.className = 'terminal-line references';

    references.forEach(function(ref, i) {
        const link = document.createElement('a');
        link.href = ref.url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = `[${i + 1}] ${ref.title}`;
        line.appendChild(link);
        if (i < references.length - 1) {
            line.appendChild(document.createTextNode('  '));
        }
    });

    terminalBody.appendChild(line);
}

function addLine(text, className) {
    const terminalBody = document.getElementById('terminal-body');
    const line = document.createElement('div');
    line.className = `terminal-line ${className}`;

    // Escape HTML, strip markdown the model emits, then link bare URLs
    const escaped = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/^#{1,4}\s+/gm, '');
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    line.innerHTML = escaped.replace(urlRegex, '<a href="$1" target="_blank" rel="noopener">$1</a>');

    terminalBody.appendChild(line);

    return line;
}

function addInputLine() {
    const terminalBody = document.getElementById('terminal-body');
    const inputLine = document.createElement('div');
    inputLine.className = 'terminal-input-line';
    const hint = sessionId ? 'Ask anything else...' : 'Ask me something...';
    inputLine.innerHTML = `
        <span class="prompt">$ </span>
        <input type="text" class="terminal-input" id="terminal-input" placeholder="${hint}" enterkeyhint="send" autocomplete="off">
        <button class="terminal-send" aria-label="Send"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg></button>
    `;
    terminalBody.appendChild(inputLine);

    const newInput = document.getElementById('terminal-input');
    newInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter' && this.value.trim()) {
            const command = this.value.trim();
            this.value = '';
            processCommand(command);
        }
    });
    wireSendButton(inputLine);
    newInput.focus();
}

function showLatest() {
    const data = window.SITE_DATA;
    if (!data || !data.recentPosts || data.recentPosts.length === 0) {
        addLine('No post data on this page.', 'system');
        return;
    }
    addLine('LATEST POSTS', 'system');
    const terminalBody = document.getElementById('terminal-body');
    data.recentPosts.forEach(function(p) {
        const line = document.createElement('div');
        line.className = 'terminal-line system';
        line.appendChild(document.createTextNode('  '));
        const link = document.createElement('a');
        link.href = p.url;
        link.textContent = p.title;
        line.appendChild(link);
        terminalBody.appendChild(line);
    });
}

function showStats() {
    const data = window.SITE_DATA;
    if (!data) {
        addLine('No site data on this page.', 'system');
        return;
    }
    addLine('SITE STATS', 'system');
    addLine('  posts          ' + data.totalPosts, 'system');
    addLine('  categories     ' + data.totalCategories, 'system');
    if (data.totalWords) {
        const hours = Math.round(data.totalWords / 200 / 60 * 10) / 10;
        addLine('  words          ' + data.totalWords.toLocaleString() + ' (about ' + hours + ' hours of reading)', 'system');
    }
    if (data.writingSince) {
        addLine('  writing since  ' + data.writingSince, 'system');
    }
    addLine('  last updated   ' + data.lastUpdated, 'system');
}

function showWhoami() {
    addLine('digitalden-agent v1.0', 'system');
    addLine('This is an AWS site, so the agent runs on AWS end to end. Amazon Bedrock retrieves from every post on this site, stored as vectors in S3, and Claude writes the answer.', 'system');
    addLine('If it hasn\'t been written here, I don\'t know it. Ask me anything.', 'system');
}

function showHelp() {
    addLine('────────────────────────────────', 'system');
    addLine('COMMANDS', 'system');
    addLine('  help      show this message', 'system');
    addLine('  clear     wipe the terminal, start fresh', 'system');
    addLine('  whoami    what this agent is', 'system');
    addLine('  latest    five newest posts', 'system');
    addLine('  stats     site numbers', 'system');
    addLine('', 'system');
    addLine('ASK ABOUT', 'system');
    addLine('  builds          agents, pipelines, infrastructure', 'system');
    addLine('  guides          Jekyll, AWS setup, step by steps', 'system');
    addLine('  architecture    cost, security, design decisions', 'system');
    addLine('────────────────────────────────', 'system');
}

function clearTerminal() {
    const terminalBody = document.getElementById('terminal-body');
    terminalBody.innerHTML = '';
    sessionId = null;
    addLine('Terminal cleared. New conversation started.', 'system');
}

function scrollToBottom() {
    const terminalBody = document.getElementById('terminal-body');
    terminalBody.scrollTop = terminalBody.scrollHeight;
}

document.addEventListener('click', function(e) {
    if (e.target.closest('.terminal')) {
        const input = document.getElementById('terminal-input');
        if (input) input.focus();
    }
});


// ── Landing page only ──────────────────────────────────────────
// Exit transition for outbound nav links. Guarded by the particles
// div so it never touches Chirpy's navigation on the agent page.
if (document.getElementById('particles-js')) {
    document.addEventListener('DOMContentLoaded', function() {
        const navLinks = document.querySelectorAll('#header nav a:not([href^="#"])');
        navLinks.forEach(function(link) {
            link.addEventListener('click', function(e) {
                if (link.target === '_blank') {
                    document.body.classList.add('is-leaving');
                    setTimeout(function() {
                        document.body.classList.remove('is-leaving');
                    }, 700);
                    return;
                }
                e.preventDefault();
                document.body.classList.add('is-leaving');
                setTimeout(function() {
                    window.location.href = link.href;
                }, 350);
            });
        });
    });

    window.addEventListener('pageshow', function() {
        document.body.classList.remove('is-leaving');
    });
}