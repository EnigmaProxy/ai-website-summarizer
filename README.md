# AI Website Summarizer

[![License:
MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js
20+](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js)](nodejs/package.json)
[![Python
3.10+](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python)](python/requirements.txt)
[![OpenAI Responses
API](https://img.shields.io/badge/OpenAI-Responses_API-412991?logo=openai)](https://platform.openai.com/docs/api-reference/responses)
[![Playwright](https://img.shields.io/badge/Browser-Playwright-2EAD33?logo=playwright)](https://playwright.dev/)

A production-ready AI website summarizer built with **Playwright**,
**OpenAI**, and **EnigmaProxy Residential Proxies**.

This repository provides equivalent **Node.js** and **Python**
implementations that browse modern JavaScript websites, extract clean
readable content, and generate structured AI summaries using the OpenAI
Responses API.

While the examples work without a proxy, they are optimized for
**EnigmaProxy Residential Proxies**, making them ideal for AI agents,
web research, market intelligence, browser automation, and large-scale
public web data collection.

> Use this project responsibly. Respect website terms, robots.txt,
> copyright, privacy, and applicable laws.

------------------------------------------------------------------------

# Powered by EnigmaProxy

This project includes first-class support for **EnigmaProxy Residential
Proxies**.

## Why EnigmaProxy?

-   🌍 Residential IPs in 200+ countries
-   🔄 Rotating & Sticky Sessions
-   ⚡ HTTP & SOCKS5 support
-   🤖 Built for AI agents and browser automation
-   📈 Perfect for web scraping, market research, SEO, and LLM data
    collection
-   🔐 Unlimited concurrent connections
-   🌎 Country, State, and City targeting
-   🛠 Works with Playwright, Puppeteer, Selenium, Requests, HTTPX,
    Axios, and more

### Resources

-   Website: https://enigmaproxy.net
-   Customer API:
    https://github.com/EnigmaProxy/enigmaproxy-customer-api
-   GitHub: https://github.com/EnigmaProxy

------------------------------------------------------------------------

# Features

-   Equivalent Node.js and Python implementations
-   Modern Playwright browser automation
-   OpenAI Responses API integration
-   Structured AI summaries
-   Markdown output
-   JSON output
-   Metadata extraction
-   Link extraction
-   Batch summarization
-   Built-in EnigmaProxy Residential Proxy support
-   Sticky sessions
-   Rotating sessions
-   Geo-targeting ready
-   Production-ready examples
-   Cross-platform compatibility
-   Automatic output generation
-   Clean HTML extraction
-   Friendly error handling

------------------------------------------------------------------------

# Repository Structure

``` text
.
├── nodejs/
├── python/
├── .env.example
├── LICENSE
└── README.md
```

Each implementation is self-contained while keeping feature parity.

------------------------------------------------------------------------

# Installation

## Node.js

``` bash
cd nodejs
npm install
npx playwright install chromium
cp ../.env.example .env
```

Run:

``` bash
npm run summarize -- https://example.com
npm run summarize:multiple -- urls.txt
npm run markdown -- https://example.com
npm run metadata -- https://example.com
npm run links -- https://example.com
```

## Python

``` bash
cd python

python -m venv .venv

source .venv/bin/activate

pip install -r requirements.txt

python -m playwright install chromium

cp ../.env.example .env
```

Run:

``` bash
python summarize.py https://example.com
python summarize_multiple.py urls.txt
python markdown.py https://example.com
python extract_metadata.py https://example.com
python extract_links.py https://example.com
```

------------------------------------------------------------------------

# Environment Variables

``` env
OPENAI_API_KEY=

OPENAI_MODEL=gpt-5.6

PROXY_SERVER=http://resi.enigmaproxy.net:12321

PROXY_USERNAME=

PROXY_PASSWORD=
```

------------------------------------------------------------------------

# EnigmaProxy Integration

Simply provide your EnigmaProxy credentials.

Supported:

-   Residential Proxies
-   Rotating Sessions
-   Sticky Sessions
-   Country Targeting
-   State Targeting
-   City Targeting
-   HTTP
-   SOCKS5

The repository automatically configures Playwright to use your proxy.

------------------------------------------------------------------------

# Why use Residential Proxies for AI?

Modern AI systems frequently browse thousands of websites.

Residential proxies help:

-   Improve reliability
-   Reduce temporary rate limits
-   Access geo-specific content
-   Scale browser automation
-   Collect public web data
-   Monitor competitors
-   Validate search results
-   Power AI research workflows

------------------------------------------------------------------------

# Use Cases

-   AI Website Summarization
-   LLM Data Collection
-   Market Research
-   Competitive Intelligence
-   SEO Research
-   Metadata Auditing
-   Documentation Indexing
-   Knowledge Base Generation
-   AI Agents
-   Browser Automation

------------------------------------------------------------------------

# Architecture

``` text
Website
    │
Playwright
    │
EnigmaProxy
    │
Extract HTML
    │
Clean Content
    │
OpenAI Responses API
    │
Structured Summary
```

------------------------------------------------------------------------

# Output Examples

-   summary.md
-   summary.json
-   metadata.json
-   links.json

------------------------------------------------------------------------

# More EnigmaProxy Resources

Explore more open-source repositories:

-   Playwright Proxy Examples
-   Selenium Proxy Examples
-   Puppeteer Proxy Examples
-   Python Requests Proxy Examples
-   EnigmaProxy Customer API

GitHub:

https://github.com/EnigmaProxy

------------------------------------------------------------------------

# Contributing

Pull requests and improvements are welcome.

Please:

-   Keep Node.js and Python implementations in sync.
-   Add tests where appropriate.
-   Do not commit credentials.
-   Preserve Playwright and optional proxy support.

------------------------------------------------------------------------

# License

MIT

------------------------------------------------------------------------

Built with ❤️ using:

-   OpenAI
-   Playwright
-   EnigmaProxy Residential Proxies

If this repository helps you, consider giving it a ⭐.
