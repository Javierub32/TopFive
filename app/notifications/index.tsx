import { FlatList, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { Screen } from 'components/Screen';
import { ReturnButton } from 'components/ReturnButton';
import { useNotificationList } from '@/Notifications/hooks/useNotificationList';
import { NotificationItem } from '@/Notifications/components/NotificationItem';
import { LoadingIndicator } from 'components/LoadingIndicator';
import { router, useLocalSearchParams } from 'expo-router';
import { useTheme } from 'context/ThemeContext';
import { ScalableMaterialIcons } from 'components/Icons';
import { useUser } from '@/User/hooks/useUser';
import { AppText } from 'components/AppText';
import { useTranslation } from 'react-i18next';
export default function NotificationsScreen() {
  const {
    loading,
    notifications,
    fetchNotifications,
    refreshNotifications,
    refreshing,
    handleAcceptNotification,
    handleDeclineNotification,
    openResourceNotification,
  } = useNotificationList();
  const { from } = useLocalSearchParams();
  const { colors } = useTheme();
  const { t } = useTranslation();

  const { handleFollow } = useUser('');

  if (loading && notifications.length === 0) {
    return (
      <Screen>
        <ReturnButton route={`/(tabs)/${from}`} title={t('notifications.title')} />
        <LoadingIndicator />
      </Screen>
    );
  }

  return (
    <Screen>
      <ReturnButton route={`/(tabs)/${from}`} title={t('notifications.title')} />
      <FlatList
        data={notifications}
        ListHeaderComponent={() => (
          <TouchableOpacity onPress={() => router.push('/topfiveWrapped')} activeOpacity={0.85} className="mb-4 mt-2 overflow-hidden rounded-2xl" accessibilityRole="button" accessibilityLabel={t('wrapped.open')}>
            <LinearGradient
              colors={['#43D6B2', colors.accent]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16 }}>
              <View className="mr-3 flex-1">
                <AppText style={{ color: '#fff', fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>TOPFIVE · 2026</AppText>
                <AppText className="mt-1" style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>{t('wrapped.open')}</AppText>
                <AppText className="mt-1" style={{ color: '#fff', opacity: 0.88 }}>{t('wrapped.notificationSubtitle')}</AppText>
              </View>
              <ScalableMaterialIcons name="auto-awesome" size={30} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>
        )}
        className="px-3"
        keyExtractor={(item) => item.key}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <NotificationItem
            notification={item}
            onAccept={(n) => handleAcceptNotification(String(n.id), n.follower_id, n.following_id)}
            onDecline={(n) =>
              handleDeclineNotification(String(n.id), n.follower_id, n.following_id)
            }
            onFollowBack={(n) => handleFollow(n.follower_id)}
            onUserPress={(n) =>
              router.push({
                pathname: 'details/user/',
                params: { username: n.user.username },
              })
            }
            onResourcePress={openResourceNotification}
          />
        )}
        onEndReached={fetchNotifications}
        onEndReachedThreshold={0.5}
        onRefresh={refreshNotifications}
        refreshing={refreshing}
        ListFooterComponent={() =>
          loading && !refreshing ? (
            <View className="py-4">
              <LoadingIndicator />
            </View>
          ) : null
        }
        contentContainerStyle={
          notifications.length === 0
            ? { flexGrow: 1, justifyContent: 'center' }
            : { paddingBottom: 20 }
        }
        ListEmptyComponent={() => (
          <View className="flex-1 items-center justify-center px-6 pb-20">
            <View
              className="mb-6 h-28 w-28 items-center justify-center rounded-full"
              style={{ backgroundColor: `${colors.secondary}20` }}>
              <ScalableMaterialIcons name="notifications-off" size={56} color={colors.secondary} />
            </View>

            <AppText
              className="mb-3 text-center font-bold"
              style={{ color: colors.primaryText, fontSize: 24 }}>
              {t('notifications.noNotifications')}
            </AppText>
            <AppText
              className="px-12 text-center text-base"
              style={{ color: colors.secondaryText, fontSize: 16 }}>
              {t('notifications.noNotificationsDescription')}
            </AppText>
          </View>
        )}
      />
    </Screen>
  );
}
