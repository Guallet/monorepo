import { CountrySheet } from '@/features/institutions/components/CountrySheet';
import {
  InstitutionButton,
  InstitutionCard,
  InstitutionLogo,
  InstitutionState,
  InstitutionText,
  institutionStyles,
} from '@/features/institutions/components/InstitutionUi';
import { countriesLabel } from '@/features/institutions/institutions';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import type {
  BankConnectionDto,
  BankInstitutionDto,
  BankProviderDto,
} from '@guallet/api-client';
import {
  useBankConnectionMutations,
  useBankInstitutions,
} from '@guallet/api-react';
import { TextInput, useTheme } from '@guallet/luna-mobile';
import { useLocales } from 'expo-localization';
import { type Href, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { ConnectedScreen } from '../components/BankScreen';

/** The API makes the bank return to a page that opens this link. */
export const BANK_CALLBACK_URL = 'guallet://bank-connections/callback';

export function BankAuthorizationScreen({
  providerId,
}: Readonly<{ providerId: string }>) {
  return (
    <ConnectedScreen providerId={providerId} title="Connect a bank">
      {(provider, connection) => (
        <BankPicker provider={provider} connection={connection} />
      )}
    </ConnectedScreen>
  );
}

function BankPicker({
  provider,
  connection,
}: Readonly<{ provider: BankProviderDto; connection: BankConnectionDto }>) {
  const { spacing } = useTheme();
  const router = useRouter();
  const region = useLocales()[0]?.regionCode ?? '';
  const [country, setCountry] = useState(
    provider.supportedCountries.includes(region) ? region : '',
  );
  const [isCountryOpen, setIsCountryOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const isStarted = useRef(false);
  const banks = useBankInstitutions(connection.id, country);
  const { authorize } = useBankConnectionMutations();
  const query = search.trim().toLocaleLowerCase();
  const matches = (banks.data ?? []).filter(({ name }) =>
    name.toLocaleLowerCase().includes(query),
  );

  async function connect(institutionId: string) {
    if (isStarted.current) return;
    isStarted.current = true;
    setIsConnecting(true);
    setError(null);
    try {
      const { redirectUrl } = await onlineOnly(() =>
        authorize.mutateAsync({
          id: connection.id,
          request: { institutionId, redirectUrl: BANK_CALLBACK_URL },
        }),
      );
      if (new URL(redirectUrl).protocol !== 'https:') {
        throw new Error('The bank page is not secure');
      }
      const result = await WebBrowser.openAuthSessionAsync(
        redirectUrl,
        BANK_CALLBACK_URL,
      );
      if (result.type === 'success') {
        // On Android the link opens the screen too: then this changes nothing.
        router.navigate(
          `/bank-connections/callback${new URL(result.url).search}` as Href,
        );
        return;
      }
      // Android can say this before the link of a finished one arrives.
      setError(
        'You left the page of the bank. If you didn’t finish, try again.',
      );
    } catch (cause) {
      setError(
        changeErrorMessage(
          cause,
          'Couldn’t open the page of the bank. Please try again.',
        ),
      );
    } finally {
      isStarted.current = false;
      setIsConnecting(false);
    }
  }

  function renderBank({ item }: { item: BankInstitutionDto }) {
    return (
      <Pressable
        accessibilityLabel={`Connect ${item.name}`}
        accessibilityRole="button"
        accessibilityState={{ disabled: isConnecting }}
        disabled={isConnecting}
        onPress={() => void connect(item.id)}
      >
        <InstitutionCard>
          <View style={[institutionStyles.row, { gap: spacing.md }]}>
            <InstitutionLogo name={item.name} imageUrl={item.logo} />
            <View style={institutionStyles.copy}>
              <InstitutionText>{item.name}</InstitutionText>
            </View>
          </View>
        </InstitutionCard>
      </Pressable>
    );
  }

  function renderEmpty() {
    if (!country) {
      return (
        <InstitutionState
          title="Where is your bank?"
          body="Choose a country to see its banks."
          action="Choose a country"
          onAction={() => setIsCountryOpen(true)}
        />
      );
    }
    if (banks.isLoading) {
      return <InstitutionState title="Loading banks…" loading />;
    }
    if (!banks.data) {
      return (
        <InstitutionState
          title="Couldn’t load the banks"
          body="Check your internet connection and try again."
          action="Try again"
          onAction={() => void banks.refetch()}
        />
      );
    }
    return (
      <InstitutionState
        title="No banks found"
        body="Try another name or country."
      />
    );
  }

  let countryLabel = 'Choose a country';
  if (country) countryLabel = `Country: ${countriesLabel([country])}`;

  return (
    <>
      <View style={{ gap: spacing.sm, padding: spacing.md }}>
        <InstitutionText secondary>
          Choose your bank and approve the access on its website. You come back
          here afterwards.
        </InstitutionText>
        <InstitutionButton
          disabled={isConnecting}
          variant="outline"
          onClick={() => setIsCountryOpen(true)}
        >
          {countryLabel}
        </InstitutionButton>
        {country && (
          <TextInput
            accessibilityLabel="Search banks"
            autoCorrect={false}
            onChangeText={setSearch}
            placeholder="Search banks"
            value={search}
          />
        )}
        {isConnecting && (
          <InstitutionText secondary>Opening your bank…</InstitutionText>
        )}
        {error && <InstitutionText error>{error}</InstitutionText>}
      </View>
      <FlatList
        contentContainerStyle={{
          gap: spacing.sm,
          padding: spacing.md,
          paddingTop: 0,
        }}
        data={matches}
        keyboardShouldPersistTaps="handled"
        keyExtractor={({ id }) => id}
        ListEmptyComponent={renderEmpty()}
        renderItem={renderBank}
      />
      <CountrySheet
        countries={provider.supportedCountries}
        open={isCountryOpen}
        value={country}
        onClose={() => setIsCountryOpen(false)}
        onSelect={(code) => {
          setCountry(code);
          setSearch('');
        }}
      />
    </>
  );
}
