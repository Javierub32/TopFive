import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
import { iconAdapter } from 'src/Profile/adapters/iconAdapter';
import { useShareProfile } from 'src/ShareProfile/hooks/useShareProfile';
import type { ResourceMap } from 'hooks/useResource';

type WrappedItem = ResourceMap[ResourceType];

const CATEGORIES: {
  key: ResourceType;
  label: 'films' | 'series' | 'games' | 'books' | 'albums';
  color: string;
  dateField: 'fechaVisionado' | 'fechaFin' | 'fechaEscucha';
}[] = [
  { key: 'pelicula', label: 'films', color: '#55A6FF', dateField: 'fechaVisionado' },
  { key: 'serie', label: 'series', color: '#FF5B83', dateField: 'fechaFin' },
  { key: 'videojuego', label: 'games', color: '#FFC21C', dateField: 'fechaFin' },
  { key: 'libro', label: 'books', color: '#00D875', dateField: 'fechaFin' },
  { key: 'cancion', label: 'albums', color: '#BD59F4', dateField: 'fechaEscucha' },
];

const YEAR = 2026;
const PANEL = '#0D2534';

function CategoryIcon({ type, color, size }: { type: ResourceType; color: string; size: number }) {
  const Icon = iconAdapter.getIcon(type);
  return <Icon color={color} size={size} />;
}

function Cover({
  item,
  color,
  size,
  placeholder,
  rotation = '0deg',
}: {
  item?: WrappedItem;
  color: string;
  size: number;
  placeholder: ReactNode;
  rotation?: string;
}) {
  const imageUrl = item?.contenido?.imagenUrl;

  return (
    <View
      style={{
        width: size,
        height: size,
        overflow: 'hidden',
        borderRadius: 22,
        borderWidth: 2,
        borderColor: color,
        backgroundColor: '#1D293B',
        transform: [{ rotate: rotation }],
      }}>
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      ) : (
        <View className="flex-1 items-center justify-center">
          {typeof placeholder === 'string' ? (
            <AppText style={{ color: '#9CA3AF', fontSize: 15 }}>{placeholder}</AppText>
          ) : (
            placeholder
          )}
        </View>
      )}
    </View>
  );
}

export default function TopFiveWrappedScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { fetchMonthlyStats, fetchResources } = useResource();
  const { shareProfile, isSharing } = useShareProfile();
  const { width } = useWindowDimensions();
  const [activeIndex, setActiveIndex] = useState(0);
  const cardRefs = useRef<(View | null)[]>([]);
  const carouselRef = useRef<ScrollView | null>(null);
  const pageWidth = Math.min(width - 24, 384);
  const cardWidth = Math.min(360, pageWidth - 8);
  const cardHeight = cardWidth * (16 / 9);

  useEffect(() => {
    if (!user?.id) return;
    AsyncStorage.setItem(`topfive_wrapped_2026_seen_${user.id}`, 'true').catch((error) =>
      console.error('Error guardando que el Wrapped se ha visto:', error)
    );
  }, [user?.id]);

  const { data, isLoading } = useQuery({
    queryKey: ['wrapped', user?.id, YEAR],
    enabled: !!user?.id,
    queryFn: async () => {
      return Promise.all(
        CATEGORIES.map(async (category) => {
          const [monthlyStats, response] = await Promise.all([
            fetchMonthlyStats(category.key, YEAR, user!.id),
            fetchResources({
              type: category.key,
              estado: 'COMPLETADO',
              targetUserId: user!.id,
              cantidad: 500,
            }),
          ]);
          const dateStart = `${YEAR}-01-01`;
          const dateEnd = `${YEAR + 1}-01-01`;
          const featured = ((response.data ?? []) as WrappedItem[])
            .filter((item) => {
              const date = (item as unknown as Record<string, unknown>)[category.dateField];
              return typeof date === 'string' && date >= dateStart && date < dateEnd && item.calificacion > 0;
            })
            .sort((a, b) => b.calificacion - a.calificacion)
            .slice(0, 2);

          return {
            ...category,
            count: monthlyStats.reduce((sum, month) => sum + month, 0),
            featured,
          };
        })
      );
    },
  });

  const slides = useMemo(() => {
    const categories = data ?? CATEGORIES.map((category) => ({ ...category, count: 0, featured: [] }));
    const total = categories.reduce((sum, category) => sum + category.count, 0);
    const topItems = categories
      .flatMap((category) => category.featured.map((item) => ({ item, color: category.color })))
      .sort((a, b) => b.item.calificacion - a.item.calificacion)
      .slice(0, 2);
    return [
      { kind: 'total' as const, count: total, topItems },
      ...categories.map((category) => ({ kind: 'category' as const, ...category })),
      { kind: 'summary' as const, count: total, categories },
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

  const handlePageChange = (index: number) => {
    const nextIndex = Math.max(0, Math.min(slides.length - 1, index));
    carouselRef.current?.scrollTo({ x: nextIndex * pageWidth, animated: true });
    setActiveIndex(nextIndex);
  };

  if (isLoading) {
    return (
      <Screen>
        <ReturnButton route="/notifications" params={{ from: 'Profile' }} title={t('wrapped.title')} />
        <LoadingIndicator />
      </Screen>
    );
  }

  return (
    <Screen>
      <ReturnButton route="/notifications" params={{ from: 'Profile' }} title={t('wrapped.title')} />
      <View className="flex-1 items-center px-3 pt-2">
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
            const color = slide.kind === 'category' ? slide.color : '#64E8B7';
            const label = slide.kind === 'category' ? t(`wrapped.categories.${slide.label}`) : '';
            const titleKey = slide.kind === 'category' ? `wrapped.headlines.${slide.label}` : '';

            return (
              <View
                key={slide.kind === 'category' ? slide.key : slide.kind}
                style={{ width: pageWidth, alignItems: 'center', paddingHorizontal: 4 }}>
                <View
                  ref={(node) => { cardRefs.current[index] = node; }}
                  collapsable={false}
                  style={{ width: cardWidth, height: cardHeight, overflow: 'hidden', backgroundColor: '#087887' }}>
                  <LinearGradient
                    colors={['#08718A', '#28AFA0', '#55D8A7']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ flex: 1, padding: cardWidth * 0.045 }}>
                    <View
                      style={{
                        flex: 1,
                        paddingHorizontal: cardWidth * 0.07,
                        paddingTop: cardHeight * 0.045,
                        paddingBottom: cardHeight * 0.035,
                        borderRadius: 30,
                        backgroundColor: PANEL,
                        justifyContent: 'space-between',
                        overflow: 'hidden',
                      }}>
                      {slide.kind === 'total' ? (
                        <>
                          <View className="items-center">
                            <AppText style={{ color: '#64E8B7', fontSize: 13, fontWeight: '800', letterSpacing: 4 }}>
                              TOPFIVE WRAPPED 2026
                            </AppText>
                            <AppText style={{ color: '#fff', fontSize: 23, lineHeight: 28, fontWeight: '800', textAlign: 'center', marginTop: cardHeight * 0.09 }}>
                              {t('wrapped.totalLead')}
                            </AppText>
                            <AppText style={{ color: '#64E8B7', fontSize: 72, lineHeight: 80, fontWeight: '900', marginTop: 12 }}>
                              {slide.count}
                            </AppText>
                            <AppText style={{ color: '#fff', fontSize: 23, fontWeight: '800', textAlign: 'center' }}>
                              {t('wrapped.totalTail')}
                            </AppText>
                          </View>
                          <View style={{ height: cardHeight * 0.28, alignItems: 'center', justifyContent: 'center' }}>
                            {slide.topItems.map((entry, itemIndex) => (
                              <View key={`${entry.color}-${entry.item.id}`} style={{ position: 'absolute', left: itemIndex === 0 ? '17%' : '40%', top: itemIndex === 0 ? '12%' : '0%' }}>
                                <Cover item={entry.item} color={entry.color} size={cardWidth * 0.43} placeholder={t('wrapped.cover')} rotation={itemIndex === 0 ? '-7deg' : '0deg'} />
                              </View>
                            ))}
                          </View>
                        </>
                      ) : slide.kind === 'category' ? (
                        <>
                          <View className="items-center">
                            <View className="flex-row items-center gap-2">
                              <CategoryIcon type={slide.key} color={slide.color} size={22} />
                              <AppText style={{ color: slide.color, fontSize: 14, fontWeight: '800', letterSpacing: 4 }}>
                                {label.toLocaleUpperCase()}
                              </AppText>
                            </View>
                            <AppText style={{ color: '#fff', fontSize: 29, lineHeight: 34, fontWeight: '900', textAlign: 'center', marginTop: cardHeight * 0.075 }}>
                              {t(titleKey)}
                            </AppText>
                          </View>
                          <View className="flex-row items-center justify-center" style={{ gap: cardWidth * 0.035 }}>
                            {slide.featured.map((item, itemIndex) => (
                              <Cover
                                key={item.id}
                                item={item}
                                color={slide.color}
                                size={cardWidth * 0.39}
                                placeholder={t('wrapped.cover')}
                                rotation={itemIndex === 0 ? '-3deg' : '4deg'}
                              />
                            ))}
                          </View>
                          <View className="items-center">
                            <AppText style={{ color: slide.color, fontSize: 63, lineHeight: 72, fontWeight: '900' }}>
                              {slide.count}
                            </AppText>
                            <AppText style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>
                              {label.toLocaleLowerCase()}
                            </AppText>
                          </View>
                        </>
                      ) : (
                        <>
                          <View className="items-center">
                            <AppText style={{ color: '#64E8B7', fontSize: 13, fontWeight: '800', letterSpacing: 4 }}>
                              TOPFIVE WRAPPED 2026
                            </AppText>
                            <AppText style={{ color: '#fff', fontSize: 28, fontWeight: '900', marginTop: 8 }}>
                              {t('wrapped.summaryTitle')}
                            </AppText>
                          </View>
                          <View style={{ gap: cardHeight * 0.012 }}>
                            {slide.categories.map((category) => (
                              <View
                                key={category.key}
                                className="flex-row items-center"
                                style={{
                                  height: cardHeight * 0.113,
                                  paddingHorizontal: 12,
                                  borderRadius: 22,
                                  backgroundColor: '#1D293B',
                                  gap: 10,
                                }}>
                                <View style={{ width: cardHeight * 0.095, height: cardHeight * 0.095 }}>
                                  <Cover
                                    item={category.featured[0]}
                                    color={category.color}
                                    size={cardHeight * 0.095}
                                    placeholder={
                                      <CategoryIcon type={category.key} color={category.color} size={cardHeight * 0.045} />
                                    }
                                  />
                                </View>
                                <AppText numberOfLines={1} style={{ flex: 1, color: '#fff', fontSize: 17, fontWeight: '800' }}>
                                  {t(`wrapped.categories.${category.label}`)}
                                </AppText>
                                <CategoryIcon type={category.key} color={category.color} size={20} />
                                <AppText style={{ width: 34, marginRight: 4, color: category.color, fontSize: 22, fontWeight: '900', textAlign: 'right' }}>
                                  {category.count}
                                </AppText>
                              </View>
                            ))}
                          </View>
                        </>
                      )}
                      <View className="flex-row items-center justify-between">
                        <View className="flex-row items-center gap-2">
                          <Image source={require('../../assets/icon.png')} style={{ width: 24, height: 24, borderRadius: 7 }} />
                          <AppText style={{ color: '#fff', fontSize: 14 }}>TopFive</AppText>
                        </View>
                        <AppText style={{ color: '#fff', fontSize: 14 }}>
                          @{user?.user_metadata?.username ?? t('wrapped.user')}
                        </AppText>
                      </View>
                    </View>
                  </LinearGradient>
                </View>
              </View>
            );
          })}
        </ScrollView>

        <View className="mt-3 flex-row items-center gap-2">
          {slides.map((slide, index) => (
            <TouchableOpacity key={slide.kind === 'category' ? slide.key : slide.kind} onPress={() => handlePageChange(index)} accessibilityRole="button">
              <View
                style={{
                  width: activeIndex === index ? 18 : 7,
                  height: 7,
                  borderRadius: 5,
                  backgroundColor: activeIndex === index ? colors.primary : colors.secondaryText,
                }}
              />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          onPress={handleShare}
          disabled={isSharing}
          className="mt-4 flex-row items-center justify-center gap-2 rounded-xl px-8 py-3"
          style={{ backgroundColor: colors.primary }}>
          <ScalableMaterialCommunityIcons name="share-variant" size={18} color="#fff" />
          <AppText style={{ color: '#fff', fontWeight: '700' }}>
            {isSharing ? t('common.loading') : t('wrapped.share')}
          </AppText>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}
