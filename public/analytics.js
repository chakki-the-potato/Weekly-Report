window.dataLayer = window.dataLayer || [];

function gtag() {
  window.dataLayer.push(arguments);
}

gtag('js', new Date());
gtag('set', { page_title: 'Weekly Report' });
gtag('config', 'G-QW4W7RCYZC');

if (window.location.hostname === 'weekmemo.com') {
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=G-QW4W7RCYZC';
  document.head.append(tag);
}
