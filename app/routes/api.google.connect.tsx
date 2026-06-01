// app/routes/api.google.connect.tsx

import type { LoaderFunctionArgs } from "react-router";
import { getGoogleAuthUrl } from "../services/google-ads.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  
  if (!shop) {
    return new Response("Missing shop parameter", { status: 400 });
  }

  try {
    const googleAuthUrl = getGoogleAuthUrl(shop);
    return new Response(null, {
      status: 302,
      headers: { Location: googleAuthUrl }
    });
  } catch (error: any) {
    console.error("Failed to generate Google OAuth URL:", error);
    return new Response(`Error: ${error.message}`, { status: 500 });
  }
};