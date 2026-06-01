// app/routes/app._index.tsx

import { useState, useEffect } from "react";
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import {
  Page,
  Card,
  Text,
  BlockStack,
  InlineStack,
  Button,
  Banner,
  Divider,
  SkeletonPage,
  SkeletonBodyText,
  Icon,
  Badge,
  ProgressBar,
  Link,
  TextField,
  Select,
  Pagination,
  DatePicker,
  Popover,
} from "@shopify/polaris";
import {
  CheckCircleIcon,
  AppsIcon,
  LogoGoogleIcon,
  CalendarIcon,
  SearchListIcon,
  ViewIcon,
  BlogIcon,
  NoteIcon,
  CartSaleIcon,
  CartUpIcon,
  PaymentIcon,
  ReceiptDollarFilledIcon,
  ExternalIcon,
  RefreshIcon,
  SearchIcon,
  CircleUpIcon,
  CircleDownIcon,
  AlertCircleIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  ArrowDownIcon,
} from "@shopify/polaris-icons";
import { authenticate } from "../shopify.server";
import { ExtensionBlocker } from "../components/ExtensionBlocker";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  return { shop: session.shop };
};

// ============================================================
// SETUP GUIDE COMPONENT (Right Sidebar)
// ============================================================
function SetupGuide({ currentStep, completedSteps }: { currentStep: number; completedSteps: boolean[] }) {
  const steps = [
    { number: 1, title: "Connect Google Account", description: "Link your Google account" },
    { number: 2, title: "Select Ads Account", description: "Choose your Google Ads account" },
    { number: 3, title: "Enable Theme Extension", description: "Add tracking to your theme" },
    { number: 4, title: "Connect Web Pixel", description: "Complete setup" },
  ];

  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">Setup Guide</Text>
        <BlockStack gap="300">
          {steps.map((step, idx) => {
            const isCompleted = completedSteps[idx];
            const isActive = currentStep === step.number;
            return (
              <div key={step.number} style={{ display: "flex", gap: "12px" }}>
                <div style={{ flexShrink: 0 }}>
                  {isCompleted ? (
                    <Icon source={CheckCircleIcon} tone="success" />
                  ) : (
                    <div style={{
                      width: "20px", height: "20px", borderRadius: "50%",
                      background: isActive ? "#005BD3" : "#E1E3E5",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      <span style={{ color: isActive ? "white" : "#8C9196", fontSize: "12px", fontWeight: "bold" }}>
                        {step.number}
                      </span>
                    </div>
                  )}
                </div>
                <div>
                  <Text variant="bodyMd" as="p" fontWeight={isActive ? "bold" : "regular"}>{step.title}</Text>
                  <Text variant="bodySm" as="p" tone="subdued">{step.description}</Text>
                </div>
              </div>
            );
          })}
        </BlockStack>
        <Divider />
        <Text variant="bodySm" as="p" tone="subdued">
          For more guidance, visit our <Link url="/app/support">knowledge base</Link>
        </Text>
      </BlockStack>
    </Card>
  );
}

// ============================================================
// SELECT ACCOUNT STEP
// ============================================================
function SelectAccountStep({ connected, googleUserEmail, googleUserName, shop, onConnect, onContinue }: {
  connected: boolean; googleUserEmail: string; googleUserName: string; shop: string;
  onConnect: () => void; onContinue: () => void;
}) {
  return (
    <BlockStack gap="400">
      <BlockStack gap="200">
        <Text variant="headingMd" as="h2">Select Account</Text>
        <Text variant="bodyMd" as="p" tone="subdued">Connect your Google account to start tracking conversions.</Text>
      </BlockStack>
      <Card>
        <BlockStack gap="300">
          <div>
            <Text variant="bodyMd" as="p" fontWeight="semibold">Google Account</Text>
            <div style={{ marginTop: "8px" }}>
              {connected
                ? <Text variant="bodyMd" as="p">{googleUserEmail || googleUserName || shop}</Text>
                : <Text variant="bodyMd" as="p" tone="subdued">No account connected</Text>}
            </div>
          </div>
          {!connected
            ? <Button variant="primary" onClick={onConnect}>Connect Google Account</Button>
            : <Button variant="primary" onClick={onContinue}>Continue</Button>}
        </BlockStack>
      </Card>
    </BlockStack>
  );
}

// ============================================================
// SELECT ADS ACCOUNT STEP
// ============================================================
function SelectAdsAccountStep({ accounts, selectedAccountId, onSelectAccount, onSave, saving, onBack }: {
  accounts: any[]; selectedAccountId: string; onSelectAccount: (id: string) => void;
  onSave: () => void; saving: boolean; onBack: () => void;
}) {
  return (
    <BlockStack gap="400">
      <BlockStack gap="200">
        <Text variant="headingMd" as="h2">Select Account</Text>
        <Text variant="bodyMd" as="p" tone="subdued">Select your Google Ads account with access to the campaign you want to track.</Text>
      </BlockStack>
      <Card>
        <BlockStack gap="300">
          {accounts.length > 0 ? (
            <>
              <select value={selectedAccountId} onChange={(e) => onSelectAccount(e.target.value)}
                style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "1px solid #c9cccf", background: "white", fontSize: "14px" }}>
                <option value="">-- Select Account --</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>{acc.descriptiveName} ({acc.id})</option>
                ))}
              </select>
              <InlineStack gap="200">
                <Button onClick={onBack}>Back</Button>
                <Button variant="primary" onClick={onSave} loading={saving}>Continue</Button>
              </InlineStack>
            </>
          ) : (
            <>
              <Text variant="bodyMd" as="p" tone="critical">No Google Ads Account Found</Text>
              <Button onClick={() => window.location.reload()}>Refresh</Button>
            </>
          )}
        </BlockStack>
      </Card>
    </BlockStack>
  );
}

// ============================================================
// THEME EXTENSION STEP
// ============================================================
function ThemeExtensionStep({ enabled, onEnable, onCheck, isEnabling, isChecking, onBack, onContinue }: {
  enabled: boolean; onEnable: () => void; onCheck: () => void; isEnabling: boolean;
  isChecking: boolean; onBack: () => void; onContinue: () => Promise<void>;
}) {
  const shopify = useAppBridge();
  const [isVerifying, setIsVerifying] = useState(false);

  const handleContinue = async () => {
    setIsVerifying(true);
    try {
      const checkRes = await fetch("/api/theme-extension/check");
      const checkData = await checkRes.json();
      if (checkData.enabled) {
        await onContinue();
      } else {
        shopify.toast.show("Theme extension not enabled yet. Please add the block and save first.", { isError: true });
      }
    } catch {
      shopify.toast.show("Failed to verify extension status", { isError: true });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <BlockStack gap="400">
      <BlockStack gap="200">
        <Text variant="headingMd" as="h2">Theme Extension</Text>
        <Text variant="bodyMd" as="p" tone="subdued">Add the Google Trackify app block to your theme to track events.</Text>
      </BlockStack>
      <Card>
        <BlockStack gap="300">
          {enabled ? (
            <>
              <InlineStack gap="200" blockAlign="center">
                <Icon source={CheckCircleIcon} tone="success" />
                <Text variant="bodyMd" as="p" fontWeight="semibold">Theme extension enabled!</Text>
              </InlineStack>
              <Button variant="primary" onClick={handleContinue} loading={isVerifying}>Continue</Button>
            </>
          ) : (
            <>
              <div style={{ background: "#F6F6F7", padding: "16px", borderRadius: "8px" }}>
                <Text variant="bodySm" as="p" fontWeight="semibold">How to enable:</Text>
                <ol style={{ margin: "12px 0 0 20px", color: "#4B5563", lineHeight: "1.8" }}>
                  <li>Click "Enable Extension" below</li>
                  <li>The theme editor will open with Google Trackify pre-selected</li>
                  <li>Click "Save" in the top right corner</li>
                  <li>Return here and click "Check Status"</li>
                </ol>
              </div>
              <InlineStack gap="200">
                <Button onClick={onBack}>Back</Button>
                <Button variant="primary" onClick={onEnable} loading={isEnabling} icon={ExternalIcon}>Enable Extension</Button>
                <Button onClick={onCheck} loading={isChecking} icon={RefreshIcon}>Check Status</Button>
              </InlineStack>
            </>
          )}
        </BlockStack>
      </Card>
    </BlockStack>
  );
}

// ============================================================
// WEB PIXEL STEP
// ============================================================
function WebPixelStep({ connected, onConnect, isConnecting, onComplete }: {
  connected: boolean; onConnect: () => void; isConnecting: boolean; onComplete: () => void;
}) {
  return (
    <BlockStack gap="400">
      <BlockStack gap="200">
        <Text variant="headingMd" as="h2">Web Pixel</Text>
        <Text variant="bodyMd" as="p" tone="subdued">Connect the web pixel to capture checkout events (works even with ad blockers).</Text>
      </BlockStack>
      <Card>
        <BlockStack gap="300">
          {connected ? (
            <>
              <InlineStack gap="200" blockAlign="center">
                <Icon source={CheckCircleIcon} tone="success" />
                <Text variant="bodyMd" as="p" fontWeight="semibold">Web pixel connected!</Text>
              </InlineStack>
              <Button variant="primary" onClick={onComplete}>Finish Setup</Button>
            </>
          ) : (
            <>
              <div style={{ background: "#F6F6F7", padding: "16px", borderRadius: "8px" }}>
                <Text variant="bodySm" as="p" fontWeight="semibold">What gets tracked:</Text>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "12px" }}>
                  <Badge>Page views</Badge>
                  <Badge>Product views</Badge>
                  <Badge>Add to cart</Badge>
                  <Badge>Checkout started</Badge>
                  <Badge tone="success">Checkout completed (with GCLID)</Badge>
                </div>
              </div>
              <Button variant="primary" onClick={onConnect} loading={isConnecting}>Connect Web Pixel</Button>
            </>
          )}
        </BlockStack>
      </Card>
    </BlockStack>
  );
}

// ============================================================
// ONBOARDING
// ============================================================
function Onboarding({ onComplete, shop }: { onComplete: () => void; shop: string }) {
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const shopify = useAppBridge();

  const [connected, setConnected] = useState(false);
  const [googleUserEmail, setGoogleUserEmail] = useState("");
  const [googleUserName, setGoogleUserName] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [saving, setSaving] = useState(false);
  const [themeEnabled, setThemeEnabled] = useState(false);
  const [isEnablingTheme, setIsEnablingTheme] = useState(false);
  const [isCheckingTheme, setIsCheckingTheme] = useState(false);
  const [webPixelConnected, setWebPixelConnected] = useState(false);
  const [isConnectingWebPixel, setIsConnectingWebPixel] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);

  useEffect(() => {
    const initCheck = async () => {
      try {
        const statusRes = await fetch("/api/google/status");
        const statusData = await statusRes.json();
        if (statusData.connected) {
          setConnected(true);
          setGoogleUserEmail(statusData.googleUserEmail);
          setGoogleUserName(statusData.googleUserName);
          setAccounts(statusData.accounts || []);
          if (statusData.googleConnection?.selectedAccountId) {
            setSelectedAccountId(statusData.googleConnection.selectedAccountId);
            setStep(3);
            const themeRes = await fetch("/api/theme-extension/check");
            const themeData = await themeRes.json();
            if (themeData.enabled) {
              setThemeEnabled(true);
              setStep(4);
              const webPixelRes = await fetch("/api/google/connect-pixel", { method: "POST" });
              const webPixelData = await webPixelRes.json();
              if (webPixelData.success) {
                setWebPixelConnected(true);
                onComplete();
                return;
              }
            }
          } else {
            setStep(2);
          }
        }
      } catch (error) {
        console.error("Init check failed:", error);
      }
      setLoadingInitial(false);
    };
    initCheck();
  }, []);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.data?.type === "google-oauth-success") {
        shopify.toast.show("Google Account connected!");
        setConnected(true);
        setStep(2);
        const res = await fetch("/api/google/status?t=" + Date.now());
        const data = await res.json();
        if (data.connected) {
          setGoogleUserEmail(data.googleUserEmail);
          setGoogleUserName(data.googleUserName);
          setAccounts(data.accounts || []);
        }
      } else if (event.data?.type === "google-oauth-error") {
        setError("Failed to connect Google account");
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [shopify]);

  const handleConnectGoogle = () => {
    const width = 600, height = 700;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;
    window.open(`/api/google/connect?shop=${encodeURIComponent(shop)}`, "Google OAuth", `width=${width},height=${height},top=${top},left=${left}`);
  };

  const handleSaveAccount = async () => {
    if (!selectedAccountId) { setError("Please select a Google Ads account"); return; }
    setSaving(true); setError("");
    try {
      const selectedAcc = accounts.find(a => a.id === selectedAccountId);
      const accountName = selectedAcc?.descriptiveName || `Account #${selectedAccountId}`;
      const response = await fetch("/api/google/save-account", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: selectedAccountId, accountName })
      });
      const data = await response.json();
      if (data.success) { shopify.toast.show("Account saved!"); setStep(3); }
      else { setError(data.error || "Failed to save account"); }
    } catch { setError("Error saving settings"); }
    finally { setSaving(false); }
  };

  const handleEnableThemeExtension = async () => {
    setIsEnablingTheme(true);
    try {
      const response = await fetch("/api/theme-extension/status", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get-deep-link" })
      });
      const data = await response.json();
      if (data.success && data.deepLinkUrl) {
        window.open(data.deepLinkUrl, "_blank");
        shopify.toast.show("After adding the block and saving, click 'Check Status'", { duration: 5000 });
      } else {
        setError("Failed to get theme editor link: " + JSON.stringify(data));
      }
    } catch (error) { setError("Error enabling theme extension: " + String(error)); }
    finally { setIsEnablingTheme(false); }
  };

  const handleCheckThemeStatus = async () => {
    setIsCheckingTheme(true);
    try {
      const response = await fetch("/api/theme-extension/check");
      const data = await response.json();
      if (data.enabled) { setThemeEnabled(true); shopify.toast.show("Theme extension is active!"); setStep(4); }
      else { shopify.toast.show("Extension not yet enabled. Please add the block and save.", { isError: true }); }
    } catch (error) { setError("Failed to check status: " + String(error)); }
    finally { setIsCheckingTheme(false); }
  };

  const handleConnectWebPixel = async () => {
    setIsConnectingWebPixel(true);
    try {
      const response = await fetch("/api/google/connect-pixel", { method: "POST" });
      const data = await response.json();
      if (data.success) {
        setWebPixelConnected(true);
        shopify.toast.show("Web pixel connected!");
        await fetch("/api/onboarding/complete", { method: "POST" });
        onComplete();
      } else { setError(data.error || "Failed to connect web pixel"); }
    } catch (error) { setError("Error connecting web pixel: " + String(error)); }
    finally { setIsConnectingWebPixel(false); }
  };

  const completedSteps = [connected, selectedAccountId !== "", themeEnabled, webPixelConnected];

  if (loadingInitial) return <SkeletonPage><SkeletonBodyText /></SkeletonPage>;

  let stepContent;
  switch (step) {
    case 1:
      stepContent = <SelectAccountStep connected={connected} googleUserEmail={googleUserEmail} googleUserName={googleUserName} shop={shop} onConnect={handleConnectGoogle} onContinue={() => setStep(2)} />;
      break;
    case 2:
      stepContent = <SelectAdsAccountStep accounts={accounts} selectedAccountId={selectedAccountId} onSelectAccount={setSelectedAccountId} onSave={handleSaveAccount} saving={saving} onBack={() => setStep(1)} />;
      break;
    case 3:
      stepContent = (
        <ThemeExtensionStep enabled={themeEnabled} onEnable={handleEnableThemeExtension} onCheck={handleCheckThemeStatus}
          isEnabling={isEnablingTheme} isChecking={isCheckingTheme} onBack={() => setStep(2)}
          onContinue={async () => {
            const checkRes = await fetch("/api/theme-extension/check");
            const checkData = await checkRes.json();
            if (checkData.enabled) setStep(4);
            else shopify.toast.show("Please enable the theme extension first", { isError: true });
          }} />
      );
      break;
    case 4:
      stepContent = <WebPixelStep connected={webPixelConnected} onConnect={handleConnectWebPixel} isConnecting={isConnectingWebPixel} onComplete={() => onComplete()} />;
      break;
    default: stepContent = null;
  }

  const progressPercent = (completedSteps.filter(c => c).length / 4) * 100;

  return (
    <Page title="Setup" subtitle="Google Ads Tracking">
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <div style={{ marginBottom: "24px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
            <Text variant="headingMd" as="p">Setup Progress</Text>
            <Text variant="bodyMd" as="p" tone="subdued">{completedSteps.filter(c => c).length}/4 completed</Text>
          </div>
          <ProgressBar progress={progressPercent} size="medium" />
        </div>
        <div style={{ display: "flex", gap: "32px" }}>
          <div style={{ flex: 2 }}>
            {error && <div style={{ marginBottom: "16px" }}><Banner tone="critical">{error}</Banner></div>}
            {stepContent}
          </div>
          <div style={{ width: "320px", flexShrink: 0 }}>
            <SetupGuide currentStep={step} completedSteps={completedSteps} />
          </div>
        </div>
      </div>
    </Page>
  );
}

// ============================================================
// FUNCTION ROW — individual item in the functions panel
// ============================================================
type FunctionStatus = "active" | "needs_attention" | "disabled" | "no_action";

function FunctionRow({ name, status, onClick }: { name: string; status: FunctionStatus; onClick?: () => void }) {
  const badgeConfig: Record<FunctionStatus, { label: string; bg: string; color: string }> = {
    active:           { label: "Active",                    bg: "#D3F0DC", color: "#1A6B3C" },
    needs_attention:  { label: "Needs Attention",           bg: "#FFF0D6", color: "#915800" },
    disabled:         { label: "Disabled",                  bg: "#F1F1F1", color: "#6D7175" },
    no_action:        { label: "No conversion action",      bg: "#FDEBD0", color: "#7D4200" },
  };
  const { label, bg, color } = badgeConfig[status];
  const iconTone = status === "active" ? "success" : "caution";

  return (
    <div
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "11px 16px", cursor: "pointer", transition: "background 0.15s",
        borderBottom: "1px solid #F1F1F1",
      }}
      onMouseEnter={e => (e.currentTarget.style.background = "#FAFAFA")}
      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <Icon source={status === "active" ? CheckCircleIcon : AlertCircleIcon} tone={iconTone} />
        <Text variant="bodyMd" as="span">{name}</Text>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <span style={{
          fontSize: "12px", fontWeight: 500, padding: "3px 10px",
          borderRadius: "20px", background: bg, color,
          whiteSpace: "nowrap",
        }}>{label}</span>
        <Icon source={ChevronRightIcon} tone="subdued" />
      </div>
    </div>
  );
}

// ============================================================
// EVENT CARD — collapsible event overview item
// ============================================================
function EventCard({ label, value, icon }: { label: string; value: number; icon: any }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      style={{
        background: "white", borderRadius: "10px", border: "1px solid #E4E5E7",
        overflow: "hidden", transition: "box-shadow 0.15s",
      }}
    >
      <button
        onClick={() => setOpen(!open)}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "13px 16px", background: "transparent", border: "none", cursor: "pointer",
          gap: "8px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Icon source={icon} tone="subdued" />
          <Text variant="bodyMd" as="span">{label}: <strong>{value}</strong></Text>
        </div>
        <Icon source={open ? ChevronDownIcon : ChevronDownIcon} tone="subdued" />
      </button>
      {open && (
        <div style={{ padding: "12px 16px", borderTop: "1px solid #F1F1F1", background: "#FAFAFA" }}>
          <Text variant="bodySm" as="p" tone="subdued">
            No breakdown data available for this period.
          </Text>
        </div>
      )}
    </div>
  );
}

// ============================================================
// DATE RANGE PICKER COMPONENT
// ============================================================
function DateRangePicker({
  start,
  end,
  onChange,
}: {
  start: string;
  end: string;
  onChange: (range: { start: string; end: string }) => void;
}) {
  const [popoverOpen, setPopoverOpen] = useState(false);

  // Parse a yyyy-mm-dd string into a local Date (avoids UTC-shift)
  const parseLocal = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  };

  const startDate = start ? parseLocal(start) : new Date();
  const endDate   = end   ? parseLocal(end)   : new Date();

  const [{ month, year }, setMonthYear] = useState({
    month: startDate.getMonth(),
    year:  startDate.getFullYear(),
  });

  const [selectedDates, setSelectedDates] = useState<{ start: Date; end: Date }>({
    start: startDate,
    end:   endDate,
  });

  const toYMD = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const formatDisplay = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  const handleChange = (range: { start: Date; end: Date }) => {
    setSelectedDates(range);
    // Only close + fire onChange once both dates are chosen
    if (range.start && range.end) {
      onChange({ start: toYMD(range.start), end: toYMD(range.end) });
      setPopoverOpen(false);
    }
  };

  const activator = (
    <button
      onClick={() => setPopoverOpen((v) => !v)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        padding: "7px 14px",
        borderRadius: "8px",
        border: "1px solid #C9CCCF",
        background: "white",
        fontSize: "13px",
        cursor: "pointer",
        whiteSpace: "nowrap",
        color: "#202223",
      }}
    >
      <Icon source={CalendarIcon} tone="subdued" />
      {start && end
        ? `${formatDisplay(selectedDates.start)} – ${formatDisplay(selectedDates.end)}`
        : "Select dates"}
    </button>
  );

  return (
    <Popover
      active={popoverOpen}
      activator={activator}
      onClose={() => setPopoverOpen(false)}
      preferredAlignment="right"
    >
      <div style={{ padding: "16px" }}>
        <DatePicker
          month={month}
          year={year}
          onChange={handleChange}
          onMonthChange={(m, y) => setMonthYear({ month: m, year: y })}
          selected={selectedDates}
          allowRange
          multiMonth
        />
        {/* Quick-select shortcuts */}
        <div style={{
          display: "flex", gap: "8px", marginTop: "12px",
          paddingTop: "12px", borderTop: "1px solid #F1F1F1", flexWrap: "wrap",
        }}>
          {[
            { label: "Today",      days: 0 },
            { label: "Last 7d",    days: 7 },
            { label: "Last 30d",   days: 30 },
            { label: "Last 90d",   days: 90 },
          ].map(({ label, days }) => (
            <button
              key={label}
              onClick={() => {
                const e = new Date();
                const s = new Date();
                s.setDate(e.getDate() - days);
                const range = { start: s, end: e };
                setSelectedDates(range);
                setMonthYear({ month: s.getMonth(), year: s.getFullYear() });
                onChange({ start: toYMD(s), end: toYMD(e) });
                setPopoverOpen(false);
              }}
              style={{
                padding: "5px 12px", borderRadius: "6px", border: "1px solid #C9CCCF",
                background: "white", fontSize: "12px", cursor: "pointer",
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </Popover>
  );
}

function Dashboard() {
  const shopify = useAppBridge();
  const [googleConnection, setGoogleConnection] = useState<any>(null);
  const [allAccounts, setAllAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showExtensionBlocker, setShowExtensionBlocker] = useState(false);
  const [checkingExtension, setCheckingExtension] = useState(false);
  const [extensionError, setExtensionError] = useState<string | null>(null);
  const [isEnablingTheme, setIsEnablingTheme] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tableSearch, setTableSearch] = useState("");
  const [selectedAccount, setSelectedAccount] = useState("all");
  const [eventStats, setEventStats] = useState({
    search: 0, viewContent: 0, lead: 0, requestQuote: 0,
    addToCart: 0, beginCheckout: 0, addPaymentInfo: 0, purchase: 0,
  });
  const [purchaseEvents, setPurchaseEvents] = useState<any[]>([]);
  const [sortField, setSortField] = useState("date");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [webPixelConnected, setWebPixelConnected] = useState(false);
  const [isConnectingPixel, setIsConnectingPixel] = useState(false);
  const itemsPerPage = 10;

  useEffect(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 30);
    setDateRange({ start: start.toISOString().split("T")[0], end: end.toISOString().split("T")[0] });
  }, []);

  const checkThemeStatus = async () => {
    try {
      const response = await fetch("/api/theme-extension/check");
      const data = await response.json();
      setShowExtensionBlocker(!data.enabled);
    } catch {}
  };

  const checkWebPixelStatus = async () => {
    try {
      const response = await fetch("/api/google/web-pixel-status");
      const data = await response.json();
      setWebPixelConnected(data.connected);
    } catch (error) {
      console.error("Failed to check web pixel status:", error);
    }
  };

  const fetchDashboardData = async () => {
    setRefreshing(true);
    try {
      const statusRes = await fetch("/api/google/status?t=" + Date.now());
      const statusData = await statusRes.json();
      if (statusData.connected) {
        setGoogleConnection(statusData.googleConnection);
        setAllAccounts(statusData.accounts || []);
      }
      await checkWebPixelStatus();
      try {
        const statsRes = await fetch(`/api/dashboard/stats?start=${dateRange.start}&end=${dateRange.end}`);
        if (statsRes.ok) {
          const s = await statsRes.json();
          setEventStats({
            search: s.search || 0, viewContent: s.viewContent || 0,
            lead: s.lead || 0, requestQuote: s.requestQuote || 0,
            addToCart: s.addToCart || 0, beginCheckout: s.beginCheckout || 0,
            addPaymentInfo: s.addPaymentInfo || 0, purchase: s.purchase || 0,
          });
        }
      } catch {}
      try {
        const eventsRes = await fetch(`/api/dashboard/events?start=${dateRange.start}&end=${dateRange.end}`);
        if (eventsRes.ok) {
          const eventsData = await eventsRes.json();
          if (eventsData?.events) setPurchaseEvents(eventsData.events);
        }
      } catch {}
    } catch {}
    finally { setRefreshing(false); setLoading(false); }
  };

  useEffect(() => {
    fetchDashboardData();
    checkThemeStatus();
  }, [dateRange]);

  const handleEnableExtension = async () => {
    setIsEnablingTheme(true);
    try {
      const response = await fetch("/api/theme-extension/status", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get-deep-link" })
      });
      const data = await response.json();
      if (data.success && data.deepLinkUrl) {
        window.open(data.deepLinkUrl, "_blank");
        shopify.toast.show("Theme editor opened. Add the block and save.", { duration: 5000 });
      }
    } catch { setExtensionError("Failed to get theme editor link"); }
    finally { setIsEnablingTheme(false); }
  };

  const handleCheckAgain = async () => {
    setCheckingExtension(true); setExtensionError(null);
    try {
      const response = await fetch("/api/theme-extension/check");
      const data = await response.json();
      setShowExtensionBlocker(!data.enabled);
      if (!data.enabled) setExtensionError("Extension still not enabled. Please add the block and save.");
      else await fetchDashboardData();
    } catch { setExtensionError("Failed to check extension status"); }
    finally { setCheckingExtension(false); }
  };

  const handleTurnOff = async () => {
    const response = await fetch("/api/theme-extension/status", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get-deep-link" })
    });
    const data = await response.json();
    if (data.success && data.deepLinkUrl) {
      window.open(data.deepLinkUrl, "_blank");
      shopify.toast.show("Open theme editor to remove the tracking block", { duration: 5000 });
    }
  };

  const handleConnectPixel = async () => {
    setIsConnectingPixel(true);
    try {
      const response = await fetch("/api/google/connect-pixel", { method: "POST" });
      const data = await response.json();
      if (data.success) {
        shopify.toast.show("Web pixel connected successfully!");
        await checkWebPixelStatus();
      } else {
        shopify.toast.show(data.error || "Failed to connect web pixel", { isError: true });
      }
    } catch (error) {
      shopify.toast.show("Error connecting web pixel", { isError: true });
    } finally {
      setIsConnectingPixel(false);
    }
  };

  const handleDisconnect = async () => {
    if (confirm("Are you sure? This will remove all Google Ads tracking from your store.")) {
      const response = await fetch("/api/google/disconnect-all", { method: "POST" });
      if (response.ok) {
        shopify.toast.show("Disconnected successfully");
        window.location.reload();
      }
    }
  };

  const handleSort = (field: string) => {
    if (sortField === field) setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDirection("desc"); }
    setCurrentPage(1);
  };

  const isThemeEnabled = !showExtensionBlocker;
  const isConnected = isThemeEnabled && googleConnection?.selectedAccountId;

  // Function statuses
  const functions: { name: string; status: FunctionStatus }[] = [
    { name: "Google Ads",             status: googleConnection?.selectedAccountId && isThemeEnabled ? "active" : "needs_attention" },
    { name: "Google Ads Remarketing", status: "needs_attention" },
    { name: "Google Tag Manager",     status: "disabled" },
    { name: "GA4",                    status: "disabled" },
    { name: "ROI Optimization",       status: "needs_attention" },
    { name: "Custom Events",          status: "needs_attention" },
    { name: "Action Optimization",    status: "no_action" },
  ];
  const activeFunctions = functions.filter(f => f.status === "active").length;
  const progressPercent = Math.round((activeFunctions / functions.length) * 100);

  const filteredEvents = purchaseEvents.filter(e =>
    e.orderId?.toLowerCase().includes(tableSearch.toLowerCase()) ||
    e.email?.toLowerCase().includes(tableSearch.toLowerCase())
  );
  const sortedEvents = [...filteredEvents].sort((a, b) => {
    let aVal: any, bVal: any;
    if (sortField === "date") { aVal = new Date(a.createdAt).getTime(); bVal = new Date(b.createdAt).getTime(); }
    else if (sortField === "orderId") { aVal = a.orderId || ""; bVal = b.orderId || ""; }
    else { aVal = a.value || 0; bVal = b.value || 0; }
    return sortDirection === "asc" ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1);
  });
  const totalPages = Math.ceil(sortedEvents.length / itemsPerPage);
  const paginatedEvents = sortedEvents.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  if (loading) return <SkeletonPage><SkeletonBodyText /></SkeletonPage>;

  return (
    <>
      <ExtensionBlocker
        open={showExtensionBlocker}
        onCheckAgain={handleCheckAgain}
        checking={checkingExtension}
        errorMessage={extensionError}
        onEnableExtension={handleEnableExtension}
      />

      <Page title="Home page">
        <BlockStack gap="500">

          {/* ── TOP ROW ── */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.7fr", gap: "20px", alignItems: "start" }}>

            {/* Left column: App status + tip card */}
            <BlockStack gap="400">

              {/* App / Google status card */}
              <div style={{ background: "white", borderRadius: "12px", border: "1px solid #E4E5E7", overflow: "hidden" }}>
                {/* App status row */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px", borderBottom: "1px solid #F1F1F1" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon source={AppsIcon} />
                    <Text variant="bodyMd" as="span" fontWeight="semibold">App status</Text>
                    <span style={{
                      display: "inline-flex", alignItems: "center", gap: "5px",
                      fontSize: "12px", fontWeight: 600, padding: "2px 10px",
                      borderRadius: "20px", background: isConnected ? "#D3F0DC" : "#FDECEA",
                      color: isConnected ? "#1A6B3C" : "#C0392B",
                    }}>
                      <span style={{
                        width: "6px", height: "6px", borderRadius: "50%",
                        background: isConnected ? "#27AE60" : "#E74C3C", display: "inline-block",
                      }} />
                      {isConnected ? "On" : "Off"}
                    </span>
                  </div>
                  <Button size="slim" onClick={handleTurnOff}>Turn off</Button>
                </div>
                
                {/* Google accounts row */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px", borderBottom: "1px solid #F1F1F1" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon source={LogoGoogleIcon} />
                    <div>
                      <Text variant="bodyMd" as="span" fontWeight="semibold">Google Accounts connected</Text>
                      {googleConnection?.selectedAccountId && (
                        <Text variant="bodySm" as="p" tone="subdued">{googleConnection.selectedAccountName}</Text>
                      )}
                    </div>
                  </div>
                  {googleConnection?.selectedAccountId ? (
                    <Button size="slim" onClick={handleDisconnect} tone="critical">Disconnect</Button>
                  ) : (
                    <Button 
                      size="slim" 
                      onClick={() => {
                        const w = 600, h = 700;
                        window.open(
                          `/api/google/connect?shop=${window.location.hostname.split(".")[0]}`,
                          "Google OAuth",
                          `width=${w},height=${h},top=${window.screen.height / 2 - h / 2},left=${window.screen.width / 2 - w / 2}`
                        );
                      }}
                    >
                      Connect
                    </Button>
                  )}
                </div>

                {/* Tracking pixel row */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon source={AppsIcon} />
                    <Text variant="bodyMd" as="span" fontWeight="semibold">Tracking pixel connected</Text>
                  </div>
                  {webPixelConnected ? (
                    <span style={{
                      display: "inline-flex", alignItems: "center", gap: "5px",
                      fontSize: "12px", fontWeight: 600, padding: "2px 10px",
                      borderRadius: "20px", background: "#D3F0DC", color: "#1A6B3C",
                    }}>
                      <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#27AE60", display: "inline-block" }} />
                      On
                    </span>
                  ) : (
                    <Button size="slim" onClick={handleConnectPixel} loading={isConnectingPixel}>Activate</Button>
                  )}
                </div>
              </div>

              {/* Tip / promo card */}
              <div style={{
                background: "white", borderRadius: "12px", border: "1px solid #E4E5E7",
                padding: "18px", display: "flex", gap: "14px", alignItems: "flex-start",
              }}>
                <div style={{
                  width: "40px", height: "40px", flexShrink: 0, borderRadius: "10px",
                  background: "#1A1A1A", display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path d="M10 2C10 2 6 6 6 10C6 12.2 7.8 14 10 14C12.2 14 14 12.2 14 10C14 6 10 2 10 2Z" fill="white" />
                    <rect x="8.5" y="14" width="3" height="4" rx="1" fill="white" />
                  </svg>
                </div>
                <div style={{ flex: 1 }}>
                  <Text variant="bodyMd" as="p" fontWeight="bold">Optimize your tracking setup</Text>
                  <Text variant="bodySm" as="p" tone="subdued">
                    Tell us what's not working — we'll review your setup and suggest improvements.
                  </Text>
                  <div style={{ marginTop: "12px" }}>
                    <Button size="slim" url="/app/support">Talk to Support</Button>
                  </div>
                </div>
              </div>

            </BlockStack>

            {/* Right column: functions panel */}
            <div style={{ background: "white", borderRadius: "12px", border: "1px solid #E4E5E7", overflow: "hidden" }}>
              {/* Header */}
              <div style={{ padding: "14px 18px", borderBottom: "1px solid #F1F1F1" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                  <Text variant="headingMd" as="p">{activeFunctions}/{functions.length} functions active</Text>
                  <Text variant="bodySm" as="p" tone="subdued">{progressPercent}%</Text>
                </div>
                <ProgressBar progress={progressPercent} size="small" tone={activeFunctions === 0 ? "critical" : "highlight"} />
              </div>
              {/* Function rows */}
              <div>
                {functions.map((fn) => (
                  <FunctionRow key={fn.name} name={fn.name} status={fn.status} onClick={() => {}} />
                ))}
              </div>
            </div>

          </div>

          {/* ── EVENT OVERVIEW ── */}
          <div>
            {/* Section header with controls */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
              <Text variant="headingMd" as="h2">Event Overview</Text>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <select
                  value={selectedAccount}
                  onChange={(e) => setSelectedAccount(e.target.value)}
                  style={{ padding: "7px 12px", borderRadius: "8px", border: "1px solid #C9CCCF", fontSize: "13px", background: "white" }}
                >
                  <option value="all">All Accounts</option>
                  {googleConnection?.selectedAccountName && (
                    <option value="current">{googleConnection.selectedAccountName}</option>
                  )}
                </select>
                <DateRangePicker
                  start={dateRange.start}
                  end={dateRange.end}
                  onChange={(range) => setDateRange(range)}
                />
                <button
                  onClick={fetchDashboardData}
                  disabled={refreshing}
                  style={{
                    padding: "7px 14px", borderRadius: "8px", border: "1px solid #C9CCCF",
                    background: "white", fontSize: "13px", cursor: "pointer", display: "flex",
                    alignItems: "center", gap: "5px", opacity: refreshing ? 0.6 : 1,
                  }}
                >
                  <Icon source={RefreshIcon} />
                  Refresh
                </button>
              </div>
            </div>

            {/* Event cards grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px" }}>
              <EventCard label="Search"           value={eventStats.search}         icon={SearchListIcon} />
              <EventCard label="View content"     value={eventStats.viewContent}    icon={ViewIcon} />
              <EventCard label="Lead"             value={eventStats.lead}           icon={BlogIcon} />
              <EventCard label="Request A Quote"  value={eventStats.requestQuote}   icon={NoteIcon} />
              <EventCard label="Add To Cart"      value={eventStats.addToCart}      icon={CartUpIcon} />
              <EventCard label="Begin Checkout"   value={eventStats.beginCheckout}  icon={CartSaleIcon} />
              <EventCard label="Add Payment Info" value={eventStats.addPaymentInfo} icon={PaymentIcon} />
              <EventCard label="Purchase"         value={eventStats.purchase}       icon={ReceiptDollarFilledIcon} />
            </div>
          </div>

          {/* ── PURCHASE EVENTS TABLE ── */}
          <div style={{ background: "white", borderRadius: "12px", border: "1px solid #E4E5E7", overflow: "hidden" }}>
            {/* Table header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: "1px solid #F1F1F1" }}>
              <Text variant="headingMd" as="h2">Purchase Events Table</Text>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                {/* Search input */}
                <div style={{ position: "relative" }}>
                  <input
                    type="text"
                    placeholder="Search orders..."
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    style={{
                      padding: "7px 12px 7px 32px", borderRadius: "8px", border: "1px solid #C9CCCF",
                      fontSize: "13px", width: "200px", background: "white",
                    }}
                  />
                  <span style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }}>
                    <Icon source={SearchIcon} tone="subdued" />
                  </span>
                </div>
                {/* Date range */}
                <DateRangePicker
                  start={dateRange.start}
                  end={dateRange.end}
                  onChange={(range) => setDateRange(range)}
                />
                <button
                  style={{
                    padding: "7px 14px", borderRadius: "8px", border: "1px solid #C9CCCF",
                    background: "white", fontSize: "13px", cursor: "pointer",
                  }}
                  onClick={fetchDashboardData}
                >
                  Refresh
                </button>
                <button
                  style={{
                    padding: "7px 14px", borderRadius: "8px", border: "1px solid #C9CCCF",
                    background: "white", fontSize: "13px", cursor: "pointer",
                    display: "flex", alignItems: "center", gap: "5px",
                  }}
                >
                  <Icon source={ArrowDownIcon} />
                  Export
                </button>
              </div>
            </div>

            {/* Table */}
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead style={{ background: "#FAFAFA" }}>
                  <tr>
                    {[
                      { label: "Date",    field: "date" },
                      { label: "Order #", field: "orderId" },
                      { label: "GCLID",   field: null },
                      { label: "Value",   field: "value" },
                      { label: "Status",  field: null },
                    ].map(({ label, field }) => (
                      <th
                        key={label}
                        onClick={field ? () => handleSort(field) : undefined}
                        style={{
                          padding: "11px 16px", textAlign: label === "Value" ? "right" : label === "Status" ? "center" : "left",
                          fontSize: "12px", fontWeight: 600, color: "#6D7175", cursor: field ? "pointer" : "default",
                          userSelect: "none", whiteSpace: "nowrap", borderBottom: "1px solid #E4E5E7",
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          {label}
                          {field && sortField === field && (
                            <Icon source={sortDirection === "asc" ? CircleUpIcon : CircleDownIcon} />
                          )}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paginatedEvents.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ padding: "52px", textAlign: "center" }}>
                        <Text variant="bodyMd" as="p" tone="subdued">No purchase events found for this period</Text>
                      </td>
                    </tr>
                  ) : (
                    paginatedEvents.map((event, idx) => (
                      <tr
                        key={event.id || idx}
                        style={{ borderBottom: idx < paginatedEvents.length - 1 ? "1px solid #F6F6F7" : "none" }}
                        onMouseEnter={e => (e.currentTarget.style.background = "#FAFAFA")}
                        onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                      >
                        <td style={{ padding: "12px 16px", fontSize: "13px", color: "#6D7175" }}>
                          {new Date(event.createdAt).toLocaleDateString()}
                        </td>
                        <td style={{ padding: "12px 16px", fontSize: "13px", fontWeight: 500 }}>
                          {event.orderName || event.orderId || "—"}
                        </td>
                        <td style={{ padding: "12px 16px", fontSize: "12px", fontFamily: "monospace", color: "#6D7175" }}>
                          {event.gclid ? event.gclid.slice(0, 14) + "…" : "—"}
                        </td>
                        <td style={{ padding: "12px 16px", fontSize: "13px", textAlign: "right", fontWeight: 600 }}>
                          ${event.value?.toFixed(2) || "0.00"}
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "center" }}>
                          <span style={{
                            fontSize: "12px", fontWeight: 500, padding: "3px 10px", borderRadius: "20px",
                            background: event.status === "sent" ? "#D3F0DC" : "#FFF0D6",
                            color: event.status === "sent" ? "#1A6B3C" : "#915800",
                          }}>
                            {event.status === "sent" ? "Tracked" : "Pending"}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div style={{ display: "flex", justifyContent: "flex-end", padding: "14px 20px", borderTop: "1px solid #F1F1F1" }}>
                <Pagination
                  hasPrevious={currentPage > 1}
                  onPrevious={() => setCurrentPage(currentPage - 1)}
                  hasNext={currentPage < totalPages}
                  onNext={() => setCurrentPage(currentPage + 1)}
                />
              </div>
            )}
          </div>

        </BlockStack>
      </Page>
    </>
  );
}

// ============================================================
// MAIN EXPORT
// ============================================================
export default function Index() {
  const { shop } = useLoaderData<typeof loader>();
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const statusRes = await fetch("/api/google/status");
        const statusData = await statusRes.json();
        if (statusData.connected && statusData.googleConnection?.selectedAccountId) {
          const themeRes = await fetch("/api/theme-extension/check");
          const themeData = await themeRes.json();
          if (themeData.enabled) setOnboardingComplete(true);
        }
      } catch {}
      finally { setChecking(false); }
    };
    checkStatus();
  }, []);

  if (checking) return <SkeletonPage><SkeletonBodyText /></SkeletonPage>;
  if (!onboardingComplete) return <Onboarding onComplete={() => setOnboardingComplete(true)} shop={shop} />;
  return <Dashboard />;
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
