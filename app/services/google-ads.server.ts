// app/services/google-ads.server.ts

import prisma from "../db.server";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_DEVELOPER_TOKEN = process.env.GOOGLE_DEVELOPER_TOKEN;

// HARDCODED - Update this when your tunnel URL permanently changes
const HARDCODED_REDIRECT_URI = "https://solaris-brick-popular-banners.trycloudflare.com/auth/google/callback";

export interface GoogleAuthTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface GoogleAdsAccount {
  resourceName: string;
  id: string;
  descriptiveName?: string;
  manager?: boolean;
}

export function getGoogleAuthUrl(shop: string): string {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error("Missing GOOGLE_CLIENT_ID in env");
  }

  const scopes = [
    "https://www.googleapis.com/auth/adwords",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
    "https://www.googleapis.com/auth/tagmanager.readonly",
    "https://www.googleapis.com/auth/analytics.readonly",
    "https://www.googleapis.com/auth/analytics.edit"
  ];

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.append("client_id", GOOGLE_CLIENT_ID);
  url.searchParams.append("redirect_uri", HARDCODED_REDIRECT_URI);
  url.searchParams.append("response_type", "code");
  url.searchParams.append("scope", scopes.join(" "));
  url.searchParams.append("access_type", "offline");
  url.searchParams.append("prompt", "consent");
  url.searchParams.append("state", shop);

  return url.toString();
}

export async function exchangeCodeForTokens(code: string): Promise<GoogleAuthTokens> {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    throw new Error("Missing Google OAuth credentials in env");
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: HARDCODED_REDIRECT_URI,
      grant_type: "authorization_code",
    }),
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    throw new Error(`Google OAuth exchange failed: ${data.error_description || data.error || "Unknown error"}`);
  }

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_in: data.expires_in,
  };
}

export async function getGoogleUserInfo(accessToken: string): Promise<{ email: string; name: string }> {
  const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: {
      "Authorization": `Bearer ${accessToken}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Failed to fetch user info: ${data.error?.message || "Unknown error"}`);
  }

  return {
    email: data.email,
    name: data.name,
  };
}

export async function refreshGoogleToken(refreshToken: string): Promise<Omit<GoogleAuthTokens, "refresh_token">> {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    throw new Error("Missing Google OAuth credentials in env");
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    throw new Error(`Google token refresh failed: ${data.error_description || data.error || "Unknown error"}`);
  }

  return {
    access_token: data.access_token,
    expires_in: data.expires_in,
  };
}

export async function getValidConnection(shopDomain: string) {
  const shop = await prisma.shop.findUnique({
    where: { domain: shopDomain },
    include: { googleConnection: true },
  });

  if (!shop || !shop.googleConnection) {
    return null;
  }

  const connection = shop.googleConnection;
  const now = new Date();

  if (connection.expiresAt.getTime() - now.getTime() < 5 * 60 * 1000) {
    try {
      const refreshed = await refreshGoogleToken(connection.refreshToken);
      const updatedConnection = await prisma.googleConnection.update({
        where: { id: connection.id },
        data: {
          accessToken: refreshed.access_token,
          expiresAt: new Date(Date.now() + refreshed.expires_in * 1000),
        },
      });

      try {
        const userInfo = await getGoogleUserInfo(refreshed.access_token);
        return {
          ...updatedConnection,
          userEmail: userInfo.email,
          userName: userInfo.name,
        };
      } catch {
        return updatedConnection;
      }
    } catch (error: any) {
      console.error(`Failed to refresh Google token for shop ${shopDomain}:`, error);
      return null;
    }
  }

  try {
    const userInfo = await getGoogleUserInfo(connection.accessToken);
    return {
      ...connection,
      userEmail: userInfo.email,
      userName: userInfo.name,
    };
  } catch (error) {
    console.error(`Failed to fetch user info for shop ${shopDomain}:`, error);
    return connection;
  }
}

export async function listAccessibleAccounts(accessToken: string): Promise<GoogleAdsAccount[]> {
  const developerToken = GOOGLE_DEVELOPER_TOKEN;
  if (!developerToken || developerToken === "your-google-developer-token") {
    throw new Error("Missing GOOGLE_DEVELOPER_TOKEN in environment");
  }

  const response = await fetch("https://googleads.googleapis.com/v24/customers:listAccessibleCustomers", {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "developer-token": developerToken,
    },
  });

  const contentType = response.headers.get("content-type");
  if (!contentType || !contentType.includes("application/json")) {
    const text = await response.text();
    console.error("Non-JSON response:", text.substring(0, 500));
    throw new Error(`Google Ads API returned status ${response.status}. This usually means your access token is invalid or expired.`);
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Google Ads API error: ${data.error?.message || JSON.stringify(data)}`);
  }

  const resourceNames: string[] = data.resourceNames || [];
  const accounts = resourceNames.map((resource) => ({
    resourceName: resource,
    id: resource.replace("customers/", ""),
  }));

  const detailedAccounts = await Promise.all(
    accounts.map(async (acc) => {
      try {
        const details = await getAccountDetails(accessToken, acc.id, developerToken);
        return {
          ...acc,
          descriptiveName: details.descriptiveName,
          manager: details.manager,
        };
      } catch (err) {
        console.error(`Failed to fetch details for customer ${acc.id}:`, err);
        return acc;
      }
    })
  );

  return detailedAccounts;
}

async function getAccountDetails(
  accessToken: string,
  customerId: string,
  developerToken: string
): Promise<{ descriptiveName?: string; manager?: boolean }> {
  const query = `
    SELECT 
      customer.id, 
      customer.descriptive_name, 
      customer.manager 
    FROM customer 
    LIMIT 1
  `;

  const response = await fetch(`https://googleads.googleapis.com/v24/customers/${customerId}/googleAds:search`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "developer-token": developerToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });

  const data = await response.json();

  if (!response.ok || !data.results || data.results.length === 0) {
    return { descriptiveName: `Customer #${customerId}`, manager: false };
  }

  const customer = data.results[0].customer;
  return {
    descriptiveName: customer.descriptiveName,
    manager: customer.manager,
  };
}

// ─────────────────────────────────────────────
// GTM API — list all containers accessible to the user
// Returns: [{ accountId, accountName, containerId, publicId (GTM-XXXXX), name }]
// ─────────────────────────────────────────────
export async function listGTMContainers(accessToken: string): Promise<{
  accountId: string;
  accountName: string;
  containerId: string;
  publicId: string;  // "GTM-XXXXXXX"
  name: string;
}[]> {
  // Step 1: list GTM accounts
  const accountsRes = await fetch(
    "https://tagmanager.googleapis.com/tagmanager/v2/accounts",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!accountsRes.ok) {
    const err = await accountsRes.json();
    throw new Error(`GTM accounts fetch failed: ${err.error?.message || accountsRes.status}`);
  }

  const accountsData = await accountsRes.json();
  const accounts: any[] = accountsData.account || [];

  if (accounts.length === 0) return [];

  // Step 2: for each account, list containers
  const results: any[] = [];

  await Promise.all(
    accounts.map(async (account: any) => {
      try {
        const containersRes = await fetch(
          `https://tagmanager.googleapis.com/tagmanager/v2/${account.path}/containers`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );

        if (!containersRes.ok) return;

        const containersData = await containersRes.json();
        const containers: any[] = containersData.container || [];

        for (const container of containers) {
          // Only include WEB containers (not AMP, iOS, Android, server)
          if (container.usageContext?.includes("WEB")) {
            results.push({
              accountId: account.accountId,
              accountName: account.name,
              containerId: container.containerId,
              publicId: container.publicId,  // "GTM-XXXXXXX"
              name: container.name,
            });
          }
        }
      } catch {
        // skip accounts we can't read
      }
    })
  );

  return results;
}

// ─────────────────────────────────────────────
// GA4 Admin API — list all properties accessible to the user
// Returns: [{ accountId, accountName, propertyId, measurementId (G-XXXXX), displayName }]
// ─────────────────────────────────────────────
export async function listGA4Properties(accessToken: string): Promise<{
  accountId: string;
  accountName: string;
  propertyId: string;   // "properties/123456789"
  measurementId: string; // "G-XXXXXXXX"
  displayName: string;
  dataStreamId: string; // needed for creating MP secret
}[]> {
  // accountSummaries gives us accounts + properties in one call
  const res = await fetch(
    "https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    const err = await res.json();
    throw new Error(`GA4 accountSummaries fetch failed: ${err.error?.message || res.status}`);
  }

  const data = await res.json();
  const summaries: any[] = data.accountSummaries || [];

  const results: any[] = [];

  // For each property, we need its data stream to get the measurementId
  await Promise.all(
    summaries.map(async (account: any) => {
      const properties: any[] = account.propertySummaries || [];

      await Promise.all(
        properties.map(async (prop: any) => {
          try {
            // Fetch data streams for this property to get measurementId
            const streamsRes = await fetch(
              `https://analyticsadmin.googleapis.com/v1beta/${prop.property}/dataStreams`,
              {
                headers: { Authorization: `Bearer ${accessToken}` },
              }
            );

            if (!streamsRes.ok) return;

            const streamsData = await streamsRes.json();
            const streams: any[] = streamsData.dataStreams || [];

            // Find the WEB stream
            const webStream = streams.find((s: any) => s.type === "WEB_DATA_STREAM");
            if (!webStream) return;

            results.push({
              accountId: account.account,           // "accounts/123"
              accountName: account.displayName,
              propertyId: prop.property,            // "properties/456"
              measurementId: webStream.webStreamData?.measurementId || "",  // "G-XXXXXXXX"
              displayName: prop.displayName,
              dataStreamId: webStream.name,         // "properties/456/dataStreams/789"
            });
          } catch {
            // skip properties we can't read
          }
        })
      );
    })
  );

  return results;
}

// ─────────────────────────────────────────────
// GA4 Admin API — auto-create a Measurement Protocol secret
// Called when merchant selects a GA4 property
// Returns the secret value (only visible at creation time)
// ─────────────────────────────────────────────
export async function createGA4MeasurementSecret(
  accessToken: string,
  dataStreamName: string  // "properties/456/dataStreams/789"
): Promise<{ secretValue: string; secretName: string }> {
  const res = await fetch(
    `https://analyticsadmin.googleapis.com/v1beta/${dataStreamName}/measurementProtocolSecrets`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        displayName: "Google Trackify (auto-created)",
      }),
    }
  );

  if (!res.ok) {
    const err = await res.json();
    throw new Error(`Failed to create MP secret: ${err.error?.message || res.status}`);
  }

  const data = await res.json();

  return {
    secretValue: data.secretValue,  // the actual secret — only shown once
    secretName: data.name,          // resource name for future reference
  };
}