// app/routes/app.settings.tsx


import { useState, useEffect, useCallback } from "react";
import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import {
  Page, Card, BlockStack, Text, Button, Banner,
  Divider, Badge, InlineStack, Select, SkeletonPage, SkeletonBodyText,
} from "@shopify/polaris";
import { CheckCircleIcon, AlertCircleIcon } from "@shopify/polaris-icons";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {};
};

export default function SettingsPage() {
  const shopify = useAppBridge();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Fetched data
  const [gtmContainers, setGtmContainers] = useState<any[]>([]);
  const [ga4Properties, setGa4Properties] = useState<any[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Selected values
  const [selectedGtm, setSelectedGtm] = useState("");
  const [selectedGa4, setSelectedGa4] = useState("");
  const [selectedGa4DataStream, setSelectedGa4DataStream] = useState("");
  const [selectedGa4MeasurementId, setSelectedGa4MeasurementId] = useState("");
  const [ga4SecretCreated, setGa4SecretCreated] = useState(false);

  // Conversion value settings
  const [conversionValue, setConversionValue] = useState("total");
  const [includeShipping, setIncludeShipping] = useState(true);
  const [includeTaxes, setIncludeTaxes] = useState(true);
  const [includeDiscount, setIncludeDiscount] = useState(true);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        setGtmContainers(data.gtmContainers || []);
        setGa4Properties(data.ga4Properties || []);
        setFetchError(data.fetchError || null);

        // Pre-fill saved values
        if (data.trackingConfig) {
          const cfg = data.trackingConfig;
          setSelectedGtm(cfg.gtmContainerId || "");
          setSelectedGa4(cfg.ga4PropertyId || "");
          setSelectedGa4DataStream(cfg.ga4DataStreamId || "");
          setSelectedGa4MeasurementId(cfg.ga4MeasurementId || "");
          setGa4SecretCreated(!!cfg.ga4ApiSecret);
          setConversionValue(cfg.conversionValue || "total");
          setIncludeShipping(cfg.includeShipping ?? true);
          setIncludeTaxes(cfg.includeTaxes ?? true);
          setIncludeDiscount(cfg.includeDiscount ?? true);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleGa4Select = (propertyId: string) => {
    setSelectedGa4(propertyId);
    setGa4SecretCreated(false); // new selection = new secret needed
    const prop = ga4Properties.find((p) => p.propertyId === propertyId);
    if (prop) {
      setSelectedGa4DataStream(prop.dataStreamId);
      setSelectedGa4MeasurementId(prop.measurementId);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gtmContainerId: selectedGtm || null,
          ga4PropertyId: selectedGa4 || null,
          ga4MeasurementId: selectedGa4MeasurementId || null,
          ga4DataStreamId: selectedGa4DataStream || null,
          conversionValue,
          includeShipping,
          includeTaxes,
          includeDiscount,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setGa4SecretCreated(!!data.trackingConfig?.ga4ApiSecret);
        shopify.toast.show("Settings saved!");
      } else {
        shopify.toast.show(data.error || "Failed to save", { isError: true });
      }
    } catch {
      shopify.toast.show("Error saving settings", { isError: true });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <SkeletonPage><SkeletonBodyText /></SkeletonPage>;

  const gtmOptions = [
    { label: "— Select GTM Container —", value: "" },
    ...gtmContainers.map((c) => ({
      label: `${c.name} (${c.publicId}) — ${c.accountName}`,
      value: c.publicId,
    })),
  ];

  const ga4Options = [
    { label: "— Select GA4 Property —", value: "" },
    ...ga4Properties.map((p) => ({
      label: `${p.displayName} (${p.measurementId}) — ${p.accountName}`,
      value: p.propertyId,
    })),
  ];

  return (
    <Page title="Settings" subtitle="Configure GTM, GA4, and conversion tracking">
      <BlockStack gap="500">

        {fetchError && (
          <Banner tone="warning" title="Could not fetch GTM/GA4 accounts">
            <Text as="p" variant="bodyMd">
              {fetchError.includes("scope") || fetchError.includes("403")
                ? "Your Google account needs to be reconnected to grant GTM and GA4 access. Go to the dashboard and click Disconnect, then reconnect."
                : fetchError}
            </Text>
          </Banner>
        )}

        {/* GTM */}
        <Card>
          <BlockStack gap="400">
            <BlockStack gap="100">
              <Text variant="headingMd" as="h2">Google Tag Manager</Text>
              <Text variant="bodySm" as="p" tone="subdued">
                Select your GTM container. We'll inject it into your theme automatically.
              </Text>
            </BlockStack>
            <Divider />
            {gtmContainers.length === 0 ? (
              <Banner tone="info">
                No GTM containers found. Make sure you have a GTM account and your
                Google account has access to it.
              </Banner>
            ) : (
              <Select
                label="GTM Container"
                options={gtmOptions}
                value={selectedGtm}
                onChange={setSelectedGtm}
                helpText="Only Web containers are shown"
              />
            )}
            {selectedGtm && (
              <InlineStack gap="200" blockAlign="center">
                <Badge tone="success">{`Selected: ${selectedGtm}`}</Badge>
                <Text variant="bodySm" as="span" tone="subdued">
                  Will be injected into your theme's &lt;head&gt;
                </Text>
              </InlineStack>
            )}
          </BlockStack>
        </Card>

        {/* GA4 */}
        <Card>
          <BlockStack gap="400">
            <BlockStack gap="100">
              <Text variant="headingMd" as="h2">Google Analytics 4</Text>
              <Text variant="bodySm" as="p" tone="subdued">
                Select your GA4 property. We'll auto-create a Measurement Protocol
                secret so purchase events bypass ad blockers server-side.
              </Text>
            </BlockStack>
            <Divider />
            {ga4Properties.length === 0 ? (
              <Banner tone="info">
                No GA4 properties found. Make sure you have a GA4 account linked
                to your Google account.
              </Banner>
            ) : (
              <Select
                label="GA4 Property"
                options={ga4Options}
                value={selectedGa4}
                onChange={handleGa4Select}
                helpText="Only properties with a web data stream are shown"
              />
            )}
            {selectedGa4MeasurementId && (
              <div style={{
                background: "#F6F6F7", borderRadius: "8px", padding: "12px 16px",
              }}>
                <BlockStack gap="200">
                  <InlineStack gap="200" blockAlign="center">
                    <Text variant="bodySm" as="span" fontWeight="semibold">Measurement ID:</Text>
                    <code style={{ fontSize: "13px", color: "#005BD3" }}>
                      {selectedGa4MeasurementId}
                    </code>
                  </InlineStack>
                  <InlineStack gap="200" blockAlign="center">
                    <Text variant="bodySm" as="span" fontWeight="semibold">API Secret:</Text>
                    {ga4SecretCreated ? (
                      <InlineStack gap="100" blockAlign="center">
                        <Badge tone="success">Auto-created ✓</Badge>
                        <Text variant="bodySm" as="span" tone="subdued">
                          Stored securely — used for server-side purchase tracking
                        </Text>
                      </InlineStack>
                    ) : (
                      <Text variant="bodySm" as="span" tone="subdued">
                        Will be auto-created when you save
                      </Text>
                    )}
                  </InlineStack>
                </BlockStack>
              </div>
            )}
          </BlockStack>
        </Card>

        {/* Conversion Value */}
        <Card>
          <BlockStack gap="400">
            <BlockStack gap="100">
              <Text variant="headingMd" as="h2">Conversion Value</Text>
              <Text variant="bodySm" as="p" tone="subdued">
                Choose what to report as the conversion value to Google Ads.
              </Text>
            </BlockStack>
            <Divider />
            <Select
              label="Base value"
              options={[
                { label: "Order total (subtotal + shipping + taxes)", value: "total" },
                { label: "Subtotal only (excluding shipping and taxes)", value: "subtotal" },
              ]}
              value={conversionValue}
              onChange={setConversionValue}
            />
            <BlockStack gap="200">
              <Text variant="bodySm" as="p" fontWeight="semibold">Include in conversion value:</Text>
              {[
                { label: "Shipping", value: includeShipping, setter: setIncludeShipping },
                { label: "Taxes", value: includeTaxes, setter: setIncludeTaxes },
                { label: "Discounts (subtracted)", value: includeDiscount, setter: setIncludeDiscount },
              ].map(({ label, value, setter }) => (
                <label
                  key={label}
                  style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
                >
                  <input
                    type="checkbox"
                    checked={value}
                    onChange={(e) => setter(e.target.checked)}
                    style={{ width: "16px", height: "16px" }}
                  />
                  <Text variant="bodyMd" as="span">{label}</Text>
                </label>
              ))}
            </BlockStack>
          </BlockStack>
        </Card>

        {/* Save */}
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Button variant="primary" onClick={handleSave} loading={saving} size="large">
            Save Settings
          </Button>
        </div>

      </BlockStack>
    </Page>
  );
}