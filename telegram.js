#!/usr/bin/env node
'use strict';

/**
 * Sends the current Excel workbook to Telegram.
 *
 *   node telegram.js
 *
 * Requires TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID (environment variables or
 * config.json -> telegram). In GitHub Actions both come from repository secrets.
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const settings = config.telegram || {};

const token = process.env.TELEGRAM_BOT_TOKEN || settings.botToken;
const chatId = process.env.TELEGRAM_CHAT_ID || settings.chatId;
const xlsxPath = path.join(ROOT, config.output.xlsx);
const summaryPath = path.join(path.dirname(xlsxPath), 'last-run.json');

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildCaption() {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  let summary = null;
  try {
    summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  } catch (_) {
    /* first run or summary missing */
  }

  if (!summary) {
    return `<b>Daily SAP Support Job Matches</b>\n${today}\n\nWorkbook attached.`;
  }

  const lines = [
    '<b>Daily SAP Support Job Matches</b>',
    `${today} Â· ${summary.newCount} new`,
  ];

  if (summary.windowCount) {
    const hours = summary.windowHours || 48;
    lines[1] += ` Â· ${summary.windowCount} in last ${hours}h`;
  }

  (summary.top || []).forEach((job, index) => {
    lines.push(
      `${index + 1}. ${escapeHtml(job.company)} â€” ${escapeHtml(job.title)} (${job.score})`,
    );
  });

  if (!summary.newCount) lines.push('No new matches today.');

  const caption = lines.join('\n');
  return caption.length > 1000 ? `${caption.slice(0, 997)}...` : caption;
}

async function main() {
  if (!token || !chatId) {
    console.log('Telegram is not configured (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID); skipping.');
    return;
  }

  if (!fs.existsSync(xlsxPath)) {
    throw new Error(`Excel file not found: ${xlsxPath}. Run "npm start" first.`);
  }

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const dailyPath = path.join(path.dirname(xlsxPath), 'daily', `jobs-${today}.xlsx`);

  // Prefer today's 48-hour snapshot. It is rebuilt on every run, so it also
  // contains jobs found earlier in the window, not only today's new rows.
  const fileToSend = fs.existsSync(dailyPath) ? dailyPath : xlsxPath;

  const form = new FormData();
  form.append('chat_id', chatId);
  form.append('caption', buildCaption());
  form.append('parse_mode', 'HTML');
  form.append(
    'document',
    new Blob([fs.readFileSync(fileToSend)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `jobs-${today}.xlsx`,
  );

  const response = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(60000),
  });

  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Telegram API ${response.status}: ${body.slice(0, 500)}`);
  }

  console.log(`Telegram: sent ${path.basename(xlsxPath)} to chat ${chatId}`);
}

main().catch((error) => {
  console.error(`Telegram error: ${error.message}`);
  process.exit(1);
});

