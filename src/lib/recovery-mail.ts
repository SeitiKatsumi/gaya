import nodemailer from 'nodemailer';

export function recoveryMailConfig() {
  const {APP_URL, SMTP_HOST, SMTP_FROM, SMTP_USER, SMTP_PASSWORD, SMTP_TENANT_ID, SMTP_CLIENT_ID, SMTP_CLIENT_SECRET} = process.env;
  const port = Number(process.env.SMTP_PORT || 587);
  if (!APP_URL || !SMTP_HOST || !SMTP_USER || !SMTP_FROM || !Number.isInteger(port) || port<1 || port>65535) return null;
  if (!URL.canParse(APP_URL)) return null;
  const url = new URL(APP_URL);
  const local = process.env.NODE_ENV!=='production' && ['localhost','127.0.0.1'].includes(url.hostname) && url.protocol==='http:';
  if (url.protocol!=='https:' && !local) return null;
  const microsoft = SMTP_TENANT_ID && SMTP_CLIENT_ID && SMTP_CLIENT_SECRET
    ? {tenant:SMTP_TENANT_ID,client:SMTP_CLIENT_ID,secret:SMTP_CLIENT_SECRET} : null;
  if (!microsoft && !SMTP_PASSWORD) return null;
  return {origin:url.origin,host:SMTP_HOST,from:SMTP_FROM,user:SMTP_USER,port,password:SMTP_PASSWORD,microsoft};
}

type Config = NonNullable<ReturnType<typeof recoveryMailConfig>>;
export async function sendRecoveryEmail(config: Config, to: string, url: URL) {
  let auth: {user:string;pass?:string;type?:'OAuth2';accessToken?:string} = {user:config.user,pass:config.password};
  if (config.microsoft) {
    const {tenant,client,secret} = config.microsoft;
    const response = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`,{
      method:'POST',signal:AbortSignal.timeout(10_000),
      body:new URLSearchParams({client_id:client,client_secret:secret,grant_type:'client_credentials',scope:'https://outlook.office365.com/.default'})
    });
    if (!response.ok) throw new Error('Não foi possível autorizar o remetente.');
    const body = await response.json() as {access_token?:string};
    if (!body.access_token) throw new Error('Autorização de e-mail indisponível.');
    auth = {type:'OAuth2',user:config.user,accessToken:body.access_token};
  }
  const transport = nodemailer.createTransport({
    host:config.host,port:config.port,secure:config.port===465,requireTLS:true,auth,
    connectionTimeout:10_000,greetingTimeout:10_000,socketTimeout:20_000
  });
  await transport.sendMail({
    from:config.from,to,subject:'Redefinição de senha · Gaya',
    text:`Você solicitou uma nova senha de acesso ao Gaya. Abra o link em até 30 minutos para escolher a senha.\n\n${url.href}\n\nSe você não fez esta solicitação, ignore esta mensagem.`
  });
}
