export async function sendSms(to: string, body: string): Promise<void> {
  console.info(`[sms] to ${to}: ${body}`);
}

export function devCodesVisible(): boolean {
  return process.env.DEV_OTP === "1";
}
