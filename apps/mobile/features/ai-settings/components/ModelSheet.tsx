import {
  InstitutionText,
  institutionStyles,
} from '@/features/institutions/components/InstitutionUi';
import type { AiModelDto } from '@guallet/api-client';
import { useAiModels } from '@guallet/api-react';
import { BottomSheet, TextInput, useTheme } from '@guallet/luna-mobile';
import { CheckIcon } from '@guallet/luna-mobile/icons';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { AiState } from './AiState';

interface ModelSheetProps {
  connectionId: string;
  isOpen: boolean;
  selectedId: string;
  onClose: () => void;
  onSelect: (model: AiModelDto) => void;
}

/** The models that a provider offers. They can be hundreds. */
export function ModelSheet({
  connectionId,
  isOpen,
  selectedId,
  onClose,
  onSelect,
}: Readonly<ModelSheetProps>) {
  const { spacing } = useTheme();
  const [search, setSearch] = useState('');

  function close() {
    setSearch('');
    onClose();
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={close}
      showCloseIcon
      snapPoints={['full']}
      title="Choose a model"
    >
      <View style={{ flex: 1, gap: spacing.sm }}>
        <TextInput
          accessibilityLabel="Search models"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setSearch}
          placeholder="Search models"
          value={search}
        />
        {isOpen && (
          <ModelList
            connectionId={connectionId}
            search={search.trim().toLowerCase()}
            selectedId={selectedId}
            onSelect={(model) => {
              onSelect(model);
              close();
            }}
          />
        )}
      </View>
    </BottomSheet>
  );
}

function ModelList({
  connectionId,
  search,
  selectedId,
  onSelect,
}: Readonly<
  Pick<ModelSheetProps, 'connectionId' | 'selectedId' | 'onSelect'> & {
    search: string;
  }
>) {
  const { colors, spacing } = useTheme();
  const { models, data, isLoading, refetch } = useAiModels(connectionId);

  if (isLoading) return <AiState title="Loading the models…" isLoading />;
  if (!data) {
    return (
      <AiState
        title="Couldn’t load the models"
        body="Check your connection, and that the API token of this provider still works."
        action="Try again"
        onAction={() => void refetch()}
      />
    );
  }
  return (
    <FlatList
      data={models.filter(({ id, name }) =>
        `${id} ${name}`.toLowerCase().includes(search),
      )}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      keyExtractor={({ id }) => id}
      ListEmptyComponent={
        <InstitutionText secondary>No matching models</InstitutionText>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityLabel={
            item.name === item.id
              ? item.id
              : [item.name, item.id].filter(Boolean).join(', ')
          }
          accessibilityRole="radio"
          accessibilityState={{ checked: item.id === selectedId }}
          onPress={() => onSelect(item)}
          style={[
            institutionStyles.target,
            institutionStyles.row,
            { gap: spacing.sm, paddingVertical: spacing.sm },
          ]}
        >
          <View style={institutionStyles.copy}>
            <InstitutionText>{item.name}</InstitutionText>
            {item.name !== item.id && (
              <InstitutionText secondary>{item.id}</InstitutionText>
            )}
          </View>
          {item.id === selectedId && (
            <CheckIcon color={colors.accent.primary} size={24} />
          )}
        </Pressable>
      )}
      style={{ flex: 1 }}
    />
  );
}
