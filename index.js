const { Client, GatewayIntentBits } = require('discord.js');
const { chromium } = require('playwright');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});


client.once('ready', () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

const HIGHLIGHTS_CHANNEL_ID = '910064651356758116';

function isHoKLink(text) {
  return text.includes('https://tl.honorofkings.com/v2/tl/');
}

function extractHoKClipId(url) {
  const match = url.match(/\/v2\/tl\/([A-Za-z0-9_]+)/);
  return match ? match[1] : null;
}


async function sniffHoKVideoUrl(clipId) {
  const url = `https://tl.honorofkings.com/v2/tl/${clipId}`;

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  let videoUrl = null;

  page.on('response', async (response) => {
    const resUrl = response.url();

    if (
      resUrl.includes('.mp4') ||
      resUrl.includes('.m3u8')
    ) {
      console.log('🎥 Video stream detected:', resUrl);
      videoUrl = resUrl;
    }
  });

  await page.goto(url, { waitUntil: 'networkidle' });

  // Give JS some time to load video
  await page.waitForTimeout(5000);

  await browser.close();

  return videoUrl;
}


async function fetchHoKPage(clipId) {
  const url = `https://tl.honorofkings.com/v2/tl/${clipId}`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0',
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch HoK page: ${res.status}`);
  }

  return await res.text();
}


client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (message.channel.id !== HIGHLIGHTS_CHANNEL_ID) return;
  if (message.reference) return;

  const content = message.content.trim();
  if (!isHoKLink(content)) return;

  const clipId = extractHoKClipId(content);
  if (!clipId) return;

  await message.reply('🎥 Extracting HoK video stream...');

  try {
    const videoUrl = await sniffHoKVideoUrl(clipId);

    if (videoUrl) {
      console.log('✅ FINAL VIDEO URL:', videoUrl);
      await message.reply(`✅ Video stream found:\n${videoUrl}`);
    } else {
      console.log('❌ No video URL found');
      await message.reply('❌ Failed to detect video stream');
    }
  } catch (err) {
    console.error(err);
    await message.reply('❌ Error while extracting video');
  }
});







client.login(process.env.BOT_TOKEN);

