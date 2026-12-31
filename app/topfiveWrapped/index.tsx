import { useMemo, useRef, useState } from 'react';
import { Image, ScrollView, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from 'components/Screen';
import { ReturnButton } from 'components/ReturnButton';
import { AppText } from 'components/AppText';
import { LoadingIndicator } from 'components/LoadingIndicator';
import { ScalableMaterialCommunityIcons } from 'components/Icons';
import { useTheme } from 'context/ThemeContext';
import { useTranslation } from 'react-i18next';
import { useAuth } from 'context/AuthContext';
import { useResource, ResourceType } from 'hooks/useResource';
import { useShareProfile } from 'src/ShareProfile/hooks/useShareProfile';


const CATEGORIES: { key: ResourceType; label: string; emoji: string }[] = [
  { key: 'pelicula', label: 'films', emoji: '🎬' },
  { key: 'serie', label: 'series', emoji: '📺' },
  { key: 'videojuego', label: 'games', emoji: '🎮' },
  { key: 'libro', label: 'books', emoji: '📚' },
  { key: 'cancion', label: 'albums', emoji: '🎵' },
];

export default function TopFiveWrappedScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { fetchMonthlyStats } = useResource();
  const { shareProfile, isSharing } = useShareProfile();
  const { width } = useWindowDimensions();
  const year = 2026;
  const [activeIndex, setActiveIndex] = useState(0);
  const cardRefs = useRef<(View | null)[]>([]);
  const carouselRef = useRef<ScrollView | null>(null);
  const pageWidth = Math.min(width - 24, 384);

  const { data, isLoading } = useQuery({
    queryKey: ['wrapped', user?.id, year],
    enabled: !!user?.id,
    queryFn: async () => {
      const results = await Promise.all(
        CATEGORIES.map(async (category) => ({
          ...category,
          count: (await fetchMonthlyStats(category.key, year, user!.id)).reduce(
            (total, month) => total + month,
            0
          ),
        }))
      );
      return results;
    },
  });

  const slides = useMemo(() => {
    const categories = data ?? CATEGORIES.map((category) => ({ ...category, count: 0 }));
    const total = categories.reduce((sum, category) => sum + category.count, 0);
    const favorite = categories.reduce(
      (best, category) => (category.count > best.count ? category : best),
      categories[0]
    );
    return [
      { kind: 'total' as const, count: total, emoji: '✨' },
      ...categories.map((category) => ({ kind: 'category' as const, ...category })),
      { kind: 'summary' as const, count: total, emoji: '🏆', favorite },
    ];
  }, [data]);

  const handleShare = async () => {
    const card = cardRefs.current[activeIndex];
    if (!card) return;
    try {
      await shareProfile({ current: card });
    } catch (error) {
      console.error('Error compartiendo una pantalla de Wrapped:', error);
    }
  };

  if (isLoading) {
    return (
      <Screen>
        <ReturnButton route="/notifications?from=Profile" title={t('wrapped.title')} />
        <LoadingIndicator />
      </Screen>
    );
  }

  return (
    <Screen>
      <ReturnButton route="/notifications?from=Profile" title={t('wrapped.title')} />
      <View className="flex-1 items-center px-3 pt-3">
        <ScrollView
          ref={carouselRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(event) =>
            setActiveIndex(Math.round(event.nativeEvent.contentOffset.x / pageWidth))
          }
          style={{ flexGrow: 0, width: pageWidth }}>
          {slides.map((slide, index) => {
            const isTotal = slide.kind === 'total';
            const isSummary = slide.kind === 'summary';
            const label = slide.kind === 'category' ? t(`wrapped.categories.${slide.label}`) : '';
            return (
              <View
                key={slide.kind === 'category' ? slide.key : slide.kind}
                style={{ width: pageWidth, alignItems: 'center', paddingHorizontal: 4 }}>
                <View
                  ref={(node) => { cardRefs.current[index] = node; }}
                  collapsable={false}
                  style={{
                    width: 360,
                    height: Math.min(600, (pageWidth - 8) * (16 / 9)),
                    maxWidth: '100%',
                    borderRadius: 28,
                    overflow: 'hidden',
                    backgroundColor: colors.background,
                  }}>
                  <LinearGradient
                    colors={isSummary ? ['#5b21b6', '#db2777', '#fb923c'] : ['#073b4c', '#118ab2', '#06d6a0']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ flex: 1, padding: 28, justifyContent: 'space-between' }}>
                    <View className="flex-row items-center justify-between">
                      <AppText style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>
                        TOPFIVE · {year}
                      </AppText>
                      <AppText style={{ fontSize: 28 }}>{slide.emoji}</AppText>
                    </View>
                    <View className="items-center">
                      <AppText style={{ color: '#fff', fontSize: 22, fontWeight: '700', textAlign: 'center' }}>
                        {isTotal ? t('wrapped.totalTitle') : isSummary ? t('wrapped.summaryTitle') : label}
                      </AppText>
                      <AppText style={{ color: '#fff', fontSize: 88, fontWeight: '800', marginTop: 16 }}>
                        {slide.count}
                      </AppText>
                      <AppText style={{ color: '#fff', fontSize: 17, textAlign: 'center', opacity: 0.9 }}>
                        {t('wrapped.completed')}
                      </AppText>
                      {slide.kind === 'summary' && (
                        <View className="mt-8 rounded-2xl bg-white/20 px-5 py-4">
                          <AppText style={{ color: '#fff', fontSize: 15, textAlign: 'center' }}>
                            {t('wrapped.favoriteCategory')}
                          </AppText>
                          <AppText style={{ color: '#fff', fontSize: 24, fontWeight: '700', textAlign: 'center', marginTop: 4 }}>
                            {t(`wrapped.categories.${slide.favorite.label}`)} · {slide.favorite.count}
                          </AppText>
                        </View>
                      )}
                    </View>
                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center gap-2">
                        <Image source={require('../../assets/icon.png')} style={{ width: 24, height: 24, borderRadius: 6 }} />
                        <AppText style={{ color: '#fff', fontWeight: '600' }}>TopFive</AppText>
                      </View>
                      <AppText style={{ color: '#fff', opacity: 0.85 }}>@{user?.user_metadata?.username ?? ''}</AppText>
                    </View>
                  </LinearGradient>
                </View>
              </View>
            );
          })}
        </ScrollView>

        <View className="mt-4 flex-row items-center gap-2">
          {slides.map((slide, index) => (
            <View
              key={slide.kind === 'category' ? slide.key : slide.kind}
              style={{
                width: activeIndex === index ? 18 : 7,
                height: 7,
                borderRadius: 5,
                backgroundColor: activeIndex === index ? colors.primary : colors.secondaryText,
              }}
            />
          ))}
        </View>

        <View className="mt-5 w-full flex-row gap-3">
          <TouchableOpacity
            onPress={() => carouselRef.current?.scrollTo({ x: Math.max(0, activeIndex - 1) * pageWidth, animated: true })}
            className="flex-1 items-center rounded-xl py-3"
            style={{ backgroundColor: colors.surfaceButton }}>
            <AppText style={{ color: colors.primaryText }}>{t('wrapped.previous')}</AppText>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleShare}
            disabled={isSharing}
            className="flex-1 flex-row items-center justify-center gap-2 rounded-xl py-3"
            style={{ backgroundColor: colors.primary }}>
            <ScalableMaterialCommunityIcons name="share-variant" size={18} color="#fff" />
            <AppText style={{ color: '#fff', fontWeight: '700' }}>
              {isSharing ? t('common.loading') : t('wrapped.share')}
            </AppText>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => carouselRef.current?.scrollTo({ x: Math.min(slides.length - 1, activeIndex + 1) * pageWidth, animated: true })}
            className="flex-1 items-center rounded-xl py-3"
            style={{ backgroundColor: colors.surfaceButton }}>
            <AppText style={{ color: colors.primaryText }}>{t('wrapped.next')}</AppText>
          </TouchableOpacity>
        </View>
      </View>
    </Screen>
  );
}
