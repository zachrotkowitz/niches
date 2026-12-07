import { useIsFocused, useRouter } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CreatorCard, EndNote, Eyebrow, NicheBand, SearchBar, SectionTitle, ShopCard } from '@/components/discover-parts';
import { FeedGrid } from '@/components/feed-grid';
import { UnderlineTabs } from '@/components/underline-tabs';
import { SearchResults, SearchSuggestions } from '@/components/discover-search';
import { usePullRefresh } from '@/components/pull-refresh';
import { DropInSearch, useDropInSearch } from '@/components/drop-in-search';
import { ChevronLeftIcon } from '@/components/icons';
import { Button, DisplayText } from '@/components/primitives';
import { SurfaceProvider } from '@/components/surface';
import { Text } from '@/components/text';
import { normalize, weekFavorites, weekOfLabel } from '@/lib/discover';
import { postPhoto } from '@/lib/demo-photos';
import { SEED_USERS } from '@/lib/seed';
import { useTabReselect } from '@/lib/tab-events';
import { inFeeds, postStats, useAppGround, useNiches, useStore } from '@/lib/store';
import { CARD_SHADOW, colors, groundSurface, NICHE_ORDER, TOUCH, type NicheId } from '@/lib/theme';

type Mode = 'browse' | 'typing' | 'results';

/**
 * Discover (founder's combined design, Nov 2026): a weekly masthead and search,
 * Explore by niche, this week's favorites, creators to know and the shops.
 * Search is Instagram-style (suggestions, then results in tabs) with Pinterest's
 * grid and related searches. Like every feed, it ends.
 */
export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { state, actions } = useStore();
  const niches = useNiches();
  const ground = useAppGround();
  const surface = groundSurface(ground);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const [mode, setMode] = useState<Mode>('browse');
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [request, setRequest] = useState('');
  const [thanks, setThanks] = useState(false);

  const favorites = useMemo(() => weekFavorites(state, []), [state]);
  // Collage photos per niche: its most-saved posts that have a picture.
  const byNiche = useMemo(() => {
    const out: Record<string, ReturnType<typeof weekFavorites>['posts']> = {};
    for (const id of NICHE_ORDER) out[id] = weekFavorites(state, [id], 3).posts.filter((p) => p.kind !== 'text' && postPhoto(p));
    return out;
  }, [state]);

  // Creators to know: verified and premium creators, each with their most-saved photo.
  const creators = useMemo(
    () =>
      SEED_USERS.filter((u) => (u.verified || u.membership) && u.id !== state.me?.id).map((u) => {
        const best = state.posts
          .filter((p) => p.authorId === u.id && inFeeds(state, p) && p.kind !== 'text' && postPhoto(p))
          .sort((a, b) => postStats(state, b).saves - postStats(state, a).saves)[0];
        return { user: u, thumb: best };
      }),
    [state],
  );
  const shopPicks = state.listings
    .filter((l) => l.sellerId !== state.me?.id && l.stock !== 0)
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 4);
  // This week's favorites can be narrowed to one niche with quiet tabs.
  const [favTab, setFavTab] = useState<'all' | NicheId>('all');
  const favShown = favorites.posts.filter((p) => favTab === 'all' || p.niche === favTab).slice(0, 6);

  const runSearch = (raw: string) => {
    const q = normalize(raw);
    if (!q) return;
    setText(raw.trim());
    setQuery(q);
    setMode('results');
    input.current?.blur();
    actions.setRecentSearches([q, ...state.recentSearches.filter((r) => r !== q)]);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const cancel = () => {
    setText('');
    setQuery('');
    setMode('browse');
    input.current?.blur();
  };
  const submitRequest = () => {
    const name = request.trim();
    if (!name) return;
    actions.requestNiche(name);
    setRequest('');
    setThanks(true);
  };

  const searching = mode !== 'browse';

  // Scroll back up a little and a slim search bar drops in at the top.
  const drop = useDropInSearch(insets.top + 150);
  // Pull down to refresh (not while searching).
  const pull = usePullRefresh(ground.text, drop.y);
  const focused = useIsFocused();
  // Tap Discover while on Discover: close any search and glide back to the top.
  useTabReselect('discover', () => {
    if (!focused) return;
    drop.hide();
    if (mode !== 'browse') leaveSearch();
    else scroll.current?.scrollTo({ y: 0, animated: true });
  });

  // Leaving a search from the tab bar looks like leaving a niche page: the
  // search slides off to the right and Discover slides in under it
  // (founder, Nov 2026). `leaving` keeps a copy of the search on top while it moves.
  const [leaving, setLeaving] = useState<{ mode: Mode; text: string; query: string } | null>(null);
  const slide = useSharedValue(1);
  const leaveSearch = () => {
    setLeaving({ mode, text, query });
    cancel();
    scroll.current?.scrollTo({ y: 0, animated: false });
    slide.set(0);
    slide.set(withTiming(1, { duration: 340, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }, (done) => done && scheduleOnRN(setLeaving, null)));
  };
  const topLayer = useAnimatedStyle(() => ({ transform: [{ translateX: slide.get() * width }] }));
  const underLayer = useAnimatedStyle(() => ({ transform: [{ translateX: -(1 - slide.get()) * width * 0.3 }] }));
  const openSearch = () => {
    drop.hide();
    scroll.current?.scrollTo({ y: 0, animated: false });
    setMode('typing');
    setTimeout(() => input.current?.focus(), 50);
  };

  return (
    <SurfaceProvider value={surface}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.ScrollView ref={scroll} onScroll={drop.onScroll} scrollEventThrottle={16} refreshControl={searching ? undefined : pull.refreshControl} style={[styles.screen, leaving ? underLayer : null]} contentContainerStyle={{ paddingTop: insets.top + (searching ? 10 : 16), paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          {/* The masthead hides while you search; the search bar stays the same element so it keeps focus. */}
          {searching ? null : (
            <View style={[styles.masthead, { borderBottomColor: ground.text }]}>
              <DisplayText size={42} color={ground.text}>Discover</DisplayText>
              <Eyebrow>{weekOfLabel()}</Eyebrow>
            </View>
          )}
          <View style={[styles.searchRow, searching ? { paddingLeft: mode === 'results' ? 8 : 20 } : null]}>
            {mode === 'results' ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Back to Discover" onPress={cancel} style={styles.backBtn}>
                <ChevronLeftIcon size={22} color={ground.text} />
              </Pressable>
            ) : null}
            <View style={{ flex: 1 }}>
              <SearchBar
                ref={input}
                compact={mode === 'results'}
                focused={mode === 'typing'}
                value={text}
                onChangeText={setText}
                onFocus={() => setMode('typing')}
                onSubmitEditing={() => runSearch(text)}
                onClear={mode === 'typing' ? () => setText('') : undefined}
                placeholder="Search dishes, people, prints…"
                accessibilityLabel="Search Niches"
              />
            </View>
            {mode === 'typing' ? (
              <Pressable accessibilityRole="button" onPress={cancel} style={styles.cancel}>
                <Text style={[styles.cancelText, { color: ground.text }]}>Cancel</Text>
              </Pressable>
            ) : null}
          </View>

          {mode === 'typing' ? <SearchSuggestions q={normalize(text)} onPick={runSearch} /> : null}
          {mode === 'results' ? <SearchResults key={query} q={query} onSearch={runSearch} /> : null}

          {searching ? null : (
            <>
              {/* Option B (founder, Dec 7 2026; canvas page "Discover · new look"): niche bands, then every section on cream cards like Home. */}
              <View style={styles.block}>
                <SectionTitle>Explore by niche</SectionTitle>
                <View style={styles.bands}>
                  {NICHE_ORDER.map((id) => {
                    const n = niches[id];
                    return (
                      <NicheBand
                        key={id}
                        niche={n}
                        posts={byNiche[id]}
                        notified={!!state.notify[id]}
                        onPress={() => (n.open ? router.push({ pathname: '/discover/[niche]', params: { niche: id } }) : actions.toggleNotify(id))}
                      />
                    );
                  })}
                </View>
              </View>

              {favorites.posts.length ? (
                <View style={styles.blockTight}>
                  <SectionTitle
                    right={
                      <Pressable accessibilityRole="button" accessibilityLabel="See all of this week’s favorites" onPress={() => router.push({ pathname: '/discover/[niche]', params: { niche: 'all' } })} style={styles.seeAll}>
                        <Text style={[styles.seeAllText, { color: ground.text }]}>See all</Text>
                      </Pressable>
                    }>
                    {favorites.lately ? 'Favorites lately' : 'This week’s favorites'}
                  </SectionTitle>
                  <View style={{ marginTop: 8 }}>
                    <UnderlineTabs
                      label="Favorites by niche"
                      value={favTab}
                      onChange={(k) => setFavTab(k as 'all' | NicheId)}
                      items={[{ key: 'all', label: 'All' }, ...NICHE_ORDER.filter((id) => niches[id].open).map((id) => ({ key: id, label: niches[id].label, color: niches[id].second }))]}
                    />
                  </View>
                  {favShown.length ? <FeedGrid posts={favShown} nicheBorders cards /> : <Text style={[styles.none, { color: ground.muted }]}>Nothing here this week yet.</Text>}
                </View>
              ) : null}

              {creators.length ? (
                <View style={styles.block}>
                  <SectionTitle>Creators to know</SectionTitle>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRail}>
                    {creators.map(({ user }) => (
                      <CreatorCard key={user.id} user={user} />
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {shopPicks.length ? (
                <View style={styles.blockTight}>
                  <SectionTitle>From the shops</SectionTitle>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRail}>
                    {shopPicks.map((l) => (
                      <ShopCard key={l.id} listing={l} />
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              <EndNote card={{ shadow: '#1F1A14' }} title="That’s this week’s favorites." body="New picks every Monday. Search for anything else." />

              <View style={[styles.request, { borderColor: ground.line }]}>
                <Text style={[styles.requestTitle, { color: ground.text }]}>Missing a niche?</Text>
                <Text style={[styles.requestBody, { color: ground.body }]}>Tell us what should open next. We open the most-requested niches once their first creators sign on.</Text>
                <TextInput
                  accessibilityLabel="Niche you want"
                  value={request}
                  onChangeText={(t) => {
                    setRequest(t);
                    setThanks(false);
                  }}
                  placeholder="e.g. Gardening, Climbing, Ceramics"
                  placeholderTextColor={ground.muted}
                  maxLength={40}
                  onSubmitEditing={submitRequest}
                  returnKeyType="send"
                  style={[styles.input, { borderColor: ground.line, color: ground.text }]}
                  selectionColor={ground.text}
                />
                <Button label="Send request" color={ground.text} disabled={!request.trim()} onPress={submitRequest} />
                {thanks ? <Text accessibilityRole="alert" style={[styles.requestBody, { color: ground.body }]}>Thanks. We’ll count your vote.</Text> : null}
                {state.nicheRequests.length > 0 ? <Text style={[styles.mine, { color: ground.muted }]}>You’ve asked for: {state.nicheRequests.join(', ')}</Text> : null}
              </View>
            </>
          )}
        </Animated.ScrollView>
        {searching ? null : pull.spinner}

        {searching ? null : (
          <DropInSearch drop={drop} placeholder="Search dishes, people, prints…" onPress={openSearch} />
        )}

        {leaving ? (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.leaving, { backgroundColor: ground.ground }, topLayer]}>
            <View style={{ paddingTop: insets.top + 10 }}>
              <View style={[styles.searchRow, { paddingLeft: leaving.mode === 'results' ? 8 : 20 }]}>
                {leaving.mode === 'results' ? (
                  <View style={styles.backBtn}>
                    <ChevronLeftIcon size={22} color={ground.text} />
                  </View>
                ) : null}
                <View style={{ flex: 1 }}>
                  <SearchBar compact={leaving.mode === 'results'} focused={leaving.mode === 'typing'} value={leaving.text} editable={false} placeholder="Search dishes, people, prints…" />
                </View>
                {leaving.mode === 'typing' ? (
                  <View style={styles.cancel}>
                    <Text style={[styles.cancelText, { color: ground.text }]}>Cancel</Text>
                  </View>
                ) : null}
              </View>
              {leaving.mode === 'typing' ? <SearchSuggestions q={normalize(leaving.text)} onPick={() => {}} /> : <SearchResults q={leaving.query} onSearch={() => {}} />}
            </View>
          </Animated.View>
        ) : null}
      </KeyboardAvoidingView>
    </SurfaceProvider>
  );
}

const styles = StyleSheet.create({
  leaving: { overflow: 'hidden', shadowColor: '#1F1A14', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: -4, height: 0 }, elevation: 8 },
  screen: { flex: 1, backgroundColor: 'transparent' },
  masthead: { marginHorizontal: 20, paddingBottom: 8, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 20, marginTop: 14 },
  backBtn: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  cancel: { minHeight: TOUCH, paddingHorizontal: 8, justifyContent: 'center', marginRight: -8 },
  cancelText: { fontSize: 16, fontWeight: '600' },
  block: { marginTop: 30 },
  blockTight: { marginTop: 18 },
  bands: { paddingTop: 12 },
  cardRail: { gap: 12, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 18 },
  none: { fontSize: 15, lineHeight: 21, paddingHorizontal: 20, paddingTop: 14 },
  seeAll: { minHeight: TOUCH, justifyContent: 'center' },
  seeAllText: { fontSize: 14, fontWeight: '700' },
  request: { margin: 14, marginTop: 24, padding: 18, borderRadius: 24, borderWidth: 1, backgroundColor: colors.card, gap: 12, ...CARD_SHADOW, shadowColor: '#1F1A14', shadowOpacity: 0.12 },
  requestTitle: { fontSize: 17, fontWeight: '700' },
  requestBody: { fontSize: 14, lineHeight: 20 },
  input: { minHeight: TOUCH + 4, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 16, backgroundColor: '#FFFFFF' },
  mine: { fontSize: 13 },
});
