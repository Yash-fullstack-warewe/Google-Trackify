// app/routes/auth.google.callback.tsx

import type { LoaderFunctionArgs } from "react-router";
import prisma from "../db.server";
import { exchangeCodeForTokens, getGoogleUserInfo } from "../services/google-ads.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const shopDomain = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error) {
    console.error("Google OAuth error from callback:", error);
    return new Response(
      `<html><body><script>
        if (window.opener) {
          window.opener.postMessage({ type: 'google-oauth-error', error: '${error}' }, '*');
        }
        setTimeout(() => window.close(), 1000);
      </script></body></html>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }

  if (!code || !shopDomain) {
    return new Response("Missing authorization code or shop state parameter", { status: 400 });
  }

  try {
    const tokens = await exchangeCodeForTokens(code);
    const expiresAt = new Date(Date.now() + 3600000); // 1 hour from now

    let shopRecord = await prisma.shop.findUnique({
      where: { domain: shopDomain }
    });

    if (!shopRecord) {
      shopRecord = await prisma.shop.create({
        data: { domain: shopDomain }
      });
    }

    // Fetch user info
    let userEmail = null;
    let userName = null;
    try {
      const userInfo = await getGoogleUserInfo(tokens.access_token);
      userEmail = userInfo.email;
      userName = userInfo.name;
    } catch (err) {
      console.error("Failed to fetch user info:", err);
    }

    await prisma.googleConnection.upsert({
      where: { shopId: shopRecord.id },
      update: {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || "",
        expiresAt: expiresAt,
        userEmail: userEmail,
        userName: userName,
        updatedAt: new Date()
      },
      create: {
        shopId: shopRecord.id,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || "",
        expiresAt: expiresAt,
        userEmail: userEmail,
        userName: userName,
      }
    });

    return new Response(
      `<html><body><script>
        if (window.opener) {
          window.opener.postMessage({ type: 'google-oauth-success' }, '*');
        }
        setTimeout(() => window.close(), 1000);
      </script></body></html>`,
      { headers: { "Content-Type": "text/html" } }
    );
  } catch (err: any) {
    console.error("Failed to complete Google token exchange:", err);
    return new Response(
      `<html><body><script>
        if (window.opener) {
          window.opener.postMessage({ type: 'google-oauth-error', error: '${err.message || "Failed to exchange authorization tokens"}' }, '*');
        }
        setTimeout(() => window.close(), 2000);
      </script></body></html>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }
};