// app/components/ExtensionBlocker.tsx

import { useAppBridge } from "@shopify/app-bridge-react";
import {
    Card,
    Text,
    Icon,
    Button,
    InlineStack,
    Box,
    Banner,
    Link
} from "@shopify/polaris";
import {
    AlertCircleIcon,
    RefreshIcon
} from '@shopify/polaris-icons';

interface ExtensionBlockerProps {
    open: boolean;
    onCheckAgain: () => void;
    checking: boolean;
    errorMessage?: string | null;
    onEnableExtension: () => void;
}

export function ExtensionBlocker({
    open,
    onCheckAgain,
    checking,
    errorMessage,
    onEnableExtension
}: ExtensionBlockerProps) {
    if (!open) return null;
    
    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            backdropFilter: 'blur(8px)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
        }}>
            <div style={{
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(4px)',
                borderRadius: '16px',
                padding: '32px',
                maxWidth: '480px',
                width: '100%',
                boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
                border: '1px solid rgba(255, 255, 255, 0.2)'
            }}>
                <div style={{ marginBottom: '24px', textAlign: 'center' }}>
                    <div style={{
                        width: '48px',
                        height: '48px',
                        background: '#FEF3F2',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 16px',
                        border: '2px solid #FECDCA'
                    }}>
                        <Icon source={AlertCircleIcon} tone="critical" />
                    </div>
                    <Text variant="headingLg" as="h1" fontWeight="bold">
                        Theme Extension Not Enabled
                    </Text>
                    <Box paddingBlockStart="100">
                        <Text variant="bodyMd" as="p" tone="subdued">
                            Google Trackify tracking extension needs to be enabled
                        </Text>
                    </Box>
                </div>

                <Card>
                    <Box padding="400">
                        <Text variant="headingSm" as="h3" fontWeight="semibold">
                            How to enable:
                        </Text>
                        <Box paddingBlockStart="200">
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <div style={{ display: 'flex', gap: '12px' }}>
                                    <div style={{
                                        width: '20px',
                                        height: '20px',
                                        background: '#E5E7EB',
                                        borderRadius: '4px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '12px',
                                        fontWeight: 'bold',
                                        color: '#4B5563'
                                    }}>1</div>
                                    <Text variant="bodyMd" as="span">Click "Enable Extension" below</Text>
                                </div>
                                <div style={{ display: 'flex', gap: '12px' }}>
                                    <div style={{
                                        width: '20px',
                                        height: '20px',
                                        background: '#E5E7EB',
                                        borderRadius: '4px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '12px',
                                        fontWeight: 'bold',
                                        color: '#4B5563'
                                    }}>2</div>
                                    <Text variant="bodyMd" as="span">Click "Add block" and select "Google Trackify Tracker"</Text>
                                </div>
                                <div style={{ display: 'flex', gap: '12px' }}>
                                    <div style={{
                                        width: '20px',
                                        height: '20px',
                                        background: '#E5E7EB',
                                        borderRadius: '4px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '12px',
                                        fontWeight: 'bold',
                                        color: '#4B5563'
                                    }}>3</div>
                                    <Text variant="bodyMd" as="span">Click "Save" in theme editor</Text>
                                </div>
                                <div style={{ display: 'flex', gap: '12px' }}>
                                    <div style={{
                                        width: '20px',
                                        height: '20px',
                                        background: '#E5E7EB',
                                        borderRadius: '4px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '12px',
                                        fontWeight: 'bold',
                                        color: '#4B5563'
                                    }}>4</div>
                                    <Text variant="bodyMd" as="span">Click "Check Again" below</Text>
                                </div>
                            </div>
                        </Box>
                    </Box>
                </Card>

                {errorMessage && (
                    <Box paddingBlockStart="400">
                        <Banner tone="critical">
                            <Text variant="bodyMd" as="p">{errorMessage}</Text>
                        </Banner>
                    </Box>
                )}

                {!errorMessage && checking === false && (
                    <Box paddingBlockStart="400">
                        <Text variant="bodySm" as="p" tone="subdued" alignment="center">
                            Changes may take a few moments to reflect. Try checking again.
                        </Text>
                    </Box>
                )}

                <Box paddingBlockStart="400">
                    <InlineStack gap="200" align="center" blockAlign="center">
                        <Button
                            variant="primary"
                            onClick={onEnableExtension}
                            size="large"
                        >
                            Enable Extension
                        </Button>
                        <Button
                            onClick={onCheckAgain}
                            loading={checking}
                            icon={RefreshIcon}
                            size="large"
                        >
                            Check Again
                        </Button>
                    </InlineStack>
                </Box>

                <Box paddingBlockStart="400">
                    <Text variant="bodySm" as="p" tone="subdued" alignment="center">
                        Need help? <Link url="/app/support">Contact support</Link>
                    </Text>
                </Box>
            </div>
        </div>
    );
}