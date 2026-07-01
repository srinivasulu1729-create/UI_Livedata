const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', error => console.log('PAGE ERROR:', error.message));
  page.on('response', response => console.log('PAGE RESPONSE:', response.status(), response.url()));
  page.on('requestfailed', request => console.log('PAGE REQUEST FAILED:', request.failure().errorText, request.url()));

  console.log('Navigating to http://localhost:5173');
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle2' });
  
  console.log('Waiting for 10 seconds...');
  await new Promise(r => setTimeout(r, 10000));
  
  await browser.close();
})();
