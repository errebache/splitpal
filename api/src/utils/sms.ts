import twilio from 'twilio';

export async function sendInviteSMS(phone: string, groupName: string, inviteLink: string): Promise<void> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;

  if (!accountSid || !authToken || !from) {
    console.warn('⚠️  Twilio not configured — SMS not sent (set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER)');
    return;
  }

  const client = twilio(accountSid, authToken);

  await client.messages.create({
    body: `💰 Tu es invité(e) à rejoindre le groupe "${groupName}" sur SplitPal !\nClique ici : ${inviteLink}`,
    from,
    to: phone,
  });
}
