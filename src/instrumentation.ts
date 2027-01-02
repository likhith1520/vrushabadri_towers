export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startMonthlyEmailCron } = await import('./lib/mail');
    startMonthlyEmailCron();
  }
}
