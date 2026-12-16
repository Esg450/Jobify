// Apply the saved theme before first paint to avoid a flash. A separate file because the
// server's Content-Security-Policy does not allow inline scripts.
try {
  const theme = localStorage.getItem('jobify.theme');
  const dark =
    theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
} catch {
  // Storage can be unavailable; the light theme is fine.
}
