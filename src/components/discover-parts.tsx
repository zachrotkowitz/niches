import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import type { ComponentRef, Ref } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions, type TextInputProps } from 'react-native';

import { Badges } from '@/components/creator';
import { ChevronLeftIcon, SearchIcon } from '@/components/icons';
import { NicheName, nicheNameWidth } from '@/components/niche-name';
import { Avatar } from '@/components/primitives';
import { useSurface } from '@/components/surface';
import { Text } from '@/components/text';
import { listingPhoto, postPhoto } from '@/lib/demo-photos';
import { formatPrice, type Listing } from '@/lib/shop';
import { inFeeds, postStats, useNiches, useStore } from '@/lib/store';
import { BODY_FONTS, CARD_SHADOW, colors, fonts, NICHE_ORDER, TOUCH, type Niche, type NicheId } from '@/lib/theme';
import { TOPICS } from '@/lib/topics';
import type { Post, User } from '@/lib/types';

/**
 * Discover's search bar: a white pill with a soft shadow. The placeholder is
 * in the italic serif; what you type is in the body font.
 */
export function SearchBar({ focused, onClear, compact, value, style, ref, ...rest }: Omit<TextInputProps, 'ref'> & { focused?: boolean; onClear?: () => void; compact?: boolean; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const surface = useSurface();
  const empty = !value;
  return (
    <View
      style={[
        styles.search,
        compact ? styles.searchCompact : null,
        { borderColor: focused ? surface.text : 'rgba(31,26,20,0.10)', borderWidth: focused ? 2 : 1 },
        compact ? null : styles.searchShadow,
      ]}>
      <SearchIcon size={compact ? 18 : 20} color={surface.text} />
      <TextInput
        ref={ref}
        value={value}
        placeholderTextColor={surface.muted}
        selectionColor={surface.text}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={[
          styles.searchInput,
          { color: surface.text },
          // The pill already shows focus (its border darkens), so no browser outline inside it.
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          empty ? { fontFamily: fonts.displayItalic, fontSize: compact ? 19 : 20 } : { fontFamily: BODY_FONTS['500'], fontSize: compact ? 17 : 18 },
          style,
        ]}
        {...rest}
      />
      {onClear && !empty ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={onClear} hitSlop={10} style={[styles.clear, { backgroundColor: surface.line }]}>
          <Text style={[styles.clearText, { color: surface.text }]}>×</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** "‹ Discover" at the top of pages opened from Discover. */
export function BackLink({ label, onPress }: { label: string; onPress: () => void }) {
  const surface = useSurface();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Back to ${label}`} onPress={onPress} style={styles.back}>
      <ChevronLeftIcon size={22} color={surface.text} />
      <Text style={[styles.backText, { color: surface.text }]}>{label}</Text>
    </Pressable>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const surface = useSurface();
  return (
    <View style={styles.sectionRow}>
      <Text accessibilityRole="header" style={[styles.section, { color: surface.text }]}>{children}</Text>
      {right}
    </View>
  );
}

/** Small uppercase label, like "Week of Nov 9" or "Recent". */
export function Eyebrow({ children, style }: { children: React.ReactNode; style?: object }) {
  const surface = useSurface();
  return <Text style={[styles.eyebrow, { color: surface.muted }, style]}>{children}</Text>;
}

/** The italic line where a Discover list ends. */
export function EndNote({ title, body, children, card }: { title: string; body?: string; children?: React.ReactNode; /** On a cream card like Home's posts (new look). */ card?: { shadow: string } }) {
  const surface = useSurface();
  if (card) {
    return (
      <View style={[styles.endCard, { shadowColor: card.shadow }]}>
        <Text style={[styles.endTitle, styles.center, { color: colors.text }]}>{title}</Text>
        {body ? <Text style={[styles.endBody, styles.center, { color: colors.textMuted }]}>{body}</Text> : null}
        {children}
      </View>
    );
  }
  return (
    <View style={[styles.end, { borderTopColor: surface.line }]}>
      <Text style={[styles.endTitle, { color: surface.text }]}>{title}</Text>
      {body ? <Text style={[styles.endBody, { color: surface.muted }]}>{body}</Text> : null}
      {children}
    </View>
  );
}

function topicLine(niche: Niche): string {
  const labels = TOPICS[niche.id].slice(0, 3).map((t, i) => (i === 0 ? t.label : t.label.toLowerCase()));
  return labels.join(', ');
}

/** Explore by niche: a three-photo collage outlined in the niche's color. */
export function NicheCard({ niche, posts, onPress, notified, current, width: fixed }: { niche: Niche; posts: Post[]; onPress: () => void; notified?: boolean; /** Home's niche list: marks the niche you're in. */ current?: boolean; width?: number }) {
  const surface = useSurface();
  const { width } = useWindowDimensions();
  const cardW = fixed ?? Math.floor((Math.min(width, 520) - 40 - 12) / 2);
  const photos = posts.map((p) => postPhoto(p)).filter(Boolean).slice(0, 3);
  const open = niche.open;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={open ? `Explore ${niche.label}` : `${niche.label}, opening soon. ${notified ? 'You’ll be notified.' : 'Tap to get notified.'}`}
      onPress={onPress}
      style={({ pressed }) => [{ width: cardW, gap: 6 }, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      {open ? (
        <View style={[styles.collage, { borderColor: niche.accent, backgroundColor: niche.accent }]}>
          <View style={{ flex: 2 }}>{photos[0] ? <Image source={photos[0]} contentFit="cover" style={StyleSheet.absoluteFill} /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: niche.field }]} />}</View>
          <View style={{ flex: 1, gap: 2 }}>
            {[1, 2].map((i) => (
              <View key={i} style={{ flex: 1 }}>
                {photos[i] ? <Image source={photos[i]} contentFit="cover" style={StyleSheet.absoluteFill} /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: niche.field }]} />}
              </View>
            ))}
          </View>
        </View>
      ) : (
        <View style={[styles.soon, { borderColor: niche.accent, backgroundColor: niche.field }]}>
          <Text style={[styles.soonText, { color: niche.ink }]}>Opening soon</Text>
        </View>
      )}
      <Text style={[styles.cardName, { color: surface.text }]}>{niche.label}</Text>
      <Text style={[styles.cardSub, { color: surface.muted }]} numberOfLines={1}>
        {current ? 'You’re here' : open ? topicLine(niche) : notified ? 'We’ll let you know' : fixed ? 'Opening soon' : 'Tap to get notified'}
      </Text>
    </Pressable>
  );
}

/** A tile in the "This week's favorites" rail. */
export function RailTile({ post }: { post: Post }) {
  const router = useRouter();
  const surface = useSurface();
  const { usersById } = useStore();
  const niche = useNiches()[post.niche];
  const photo = postPhoto(post);
  const title = post.previewTitle || post.mediaLabel || post.caption;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${niche.label} post: ${title}`}
      onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
      style={({ pressed }) => [{ width: 150 }, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <View style={[styles.railFrame, { borderColor: niche.accent, backgroundColor: post.mediaColor ?? niche.field }]}>
        {photo ? (
          <Image source={photo} contentFit="cover" style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: niche.field, padding: 12, justifyContent: 'flex-end' }]}>
            <Text style={{ color: niche.ink, fontSize: 14, fontWeight: '600', lineHeight: 18 }} numberOfLines={6}>{post.caption}</Text>
          </View>
        )}
      </View>
      <Text style={[styles.tileTitle, { color: surface.text }]} numberOfLines={2}>{title}</Text>
      <Text style={[styles.tileSub, { color: surface.muted }]} numberOfLines={1}>{usersById[post.authorId]?.username}</Text>
    </Pressable>
  );
}

/** Shop tile for Discover: the price sits in the text under the photo, not on a tag. */
export function ShopTile({ listing, width }: { listing: Listing; width: number }) {
  const router = useRouter();
  const surface = useSurface();
  const { usersById } = useStore();
  const niche = useNiches()[listing.niche];
  const photo = listingPhoto(listing);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${formatPrice(listing.priceCents)}, from ${usersById[listing.sellerId]?.username ?? 'a seller'}`}
      onPress={() => router.push({ pathname: '/shop/[id]', params: { id: listing.id } })}
      style={({ pressed }) => [{ width }, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <View style={[styles.shopFrame, { borderColor: niche.accent, backgroundColor: listing.mediaColor }]}>
        {photo ? <Image source={photo} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
      </View>
      <Text style={[styles.tileTitle, { color: surface.text }]} numberOfLines={2}>{listing.title}</Text>
      <Text style={[styles.tileSub, { color: surface.muted }]} numberOfLines={1}>
        <Text style={{ color: surface.text, fontWeight: '700' }}>{formatPrice(listing.priceCents)}</Text>
        {listing.format === 'digital' ? ' · Digital' : ''} · {usersById[listing.sellerId]?.username}
      </Text>
    </Pressable>
  );
}

/** A person with a Follow button. Neutral colors on the app background; ink on a niche flood. */
export function PersonRow({ user, subtitle, serifSubtitle, thumb, onPress, first }: { user: User; subtitle?: string; serifSubtitle?: boolean; thumb?: Post; onPress?: () => void; /** First row in a card: no line above it. */ first?: boolean }) {
  const router = useRouter();
  const surface = useSurface();
  const { state, actions } = useStore();
  const following = !!state.following[user.id];
  const photo = thumb ? postPhoto(thumb) : undefined;
  return (
    <View style={[styles.person, { borderTopColor: surface.line }, first && { borderTopWidth: 0 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${user.displayName}’s profile`}
        onPress={onPress ?? (() => router.push({ pathname: '/user/[id]', params: { id: user.id } }))}
        style={styles.personMain}>
        <Avatar user={user} size={46} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={[styles.personName, { color: surface.text }]} numberOfLines={1}>{user.displayName}</Text>
            <Badges user={user} size={14} />
          </View>
          <Text style={serifSubtitle ? [styles.personSerif, { color: surface.body }] : [styles.personSub, { color: surface.muted }]} numberOfLines={1}>
            {subtitle ?? user.username}
          </Text>
        </View>
        {photo ? <Image source={photo} contentFit="cover" style={styles.personThumb} accessibilityElementsHidden importantForAccessibility="no" /> : null}
      </Pressable>
      {photo ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: following }}
          accessibilityLabel={following ? `Following ${user.username}` : `Follow ${user.username}`}
          onPress={() => actions.toggleFollow(user.id)}
          hitSlop={4}
          style={({ pressed }) => [
            styles.follow,
            following ? { borderColor: surface.line, borderWidth: 1.5 } : { backgroundColor: surface.text },
            { transform: [{ scale: pressed ? 0.96 : 1 }] },
          ]}>
          <Text style={[styles.followText, { color: following ? surface.text : surface.flood ? '#FFFFFF' : surface.ground }]}>{following ? 'Following' : 'Follow'}</Text>
        </Pressable>
      )}
    </View>
  );
}

/**
 * Explore by niche, new look (founder picked option B, Dec 7 2026; canvas page
 * "Discover · new look"): each niche is a wide band in its own screen color,
 * like a slice of its Home, with the script name, its first topic and a peek of
 * three photos. Tap to open the niche's page; Gym asks to be notified.
 */
export function NicheBand({ niche, posts, onPress, notified }: { niche: Niche; posts: Post[]; onPress: () => void; notified?: boolean }) {
  const photos = posts.map((p) => postPhoto(p)).filter(Boolean).slice(0, 3);
  const open = niche.open;
  const size = Math.min(40, Math.floor(210 / nicheNameWidth(niche.label)));
  const white = niche.mid.toUpperCase() === '#FFFFFF';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={open ? `Explore ${niche.label}` : `${niche.label}, opening soon. ${notified ? 'You’ll be notified.' : 'Tap to get notified.'}`}
      onPress={onPress}
      style={({ pressed }) => [styles.band, { backgroundColor: niche.mid, shadowColor: niche.ink }, white && { borderWidth: 1, borderColor: `${niche.ink}1F` }, { transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
      <View style={styles.bandTop}>
        <NicheName name={niche.label} size={size} color={niche.onFlood} />
        {open ? (
          <View style={styles.bandMore}>
            <Text style={[styles.bandMoreText, { color: niche.ink }]}>{TOPICS[niche.id][0]?.label ?? 'See'} & more</Text>
            <View style={{ transform: [{ rotate: '180deg' }] }}>
              <ChevronLeftIcon size={16} color={niche.ink} />
            </View>
          </View>
        ) : null}
      </View>
      {open ? (
        <View style={styles.bandPhotos}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.bandPhoto, { backgroundColor: niche.field }]}>
              {photos[i] ? <Image source={photos[i]} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
            </View>
          ))}
        </View>
      ) : (
        <Text style={[styles.bandSoon, { color: niche.ink }]}>{notified ? 'Opening soon · we’ll let you know' : 'Opening soon · tap to get notified'}</Text>
      )}
    </Pressable>
  );
}

/** The niche a creator posts in most. */
function mainNiche(posts: Post[]): NicheId {
  const count: Partial<Record<NicheId, number>> = {};
  for (const p of posts) count[p.niche] = (count[p.niche] ?? 0) + 1;
  return NICHE_ORDER.reduce((best, id) => ((count[id] ?? 0) > (count[best] ?? 0) ? id : best), NICHE_ORDER[0]);
}

/**
 * Creators to know, new look: a cream card with three of their most-saved
 * photos across the top, their picture, name, niche, their line in the serif,
 * and Follow in their niche's dark color. Outlined in that niche's color, since
 * Discover mixes niches.
 */
export function CreatorCard({ user }: { user: User }) {
  const router = useRouter();
  const { state, actions } = useStore();
  const niches = useNiches();
  const posts = state.posts.filter((p) => p.authorId === user.id && inFeeds(state, p) && p.kind !== 'text');
  const niche = niches[mainNiche(posts)];
  const photos = posts
    .filter((p) => postPhoto(p))
    .sort((a, b) => postStats(state, b).saves - postStats(state, a).saves)
    .slice(0, 3)
    .map((p) => postPhoto(p));
  const following = !!state.following[user.id];
  const line = user.membership?.tagline ?? user.bio;
  return (
    <View style={[styles.creator, { shadowColor: niche.ink, borderColor: niche.second }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`View ${user.displayName}’s profile`} onPress={() => router.push({ pathname: '/user/[id]', params: { id: user.id } })}>
        {/* As many photos as they have (up to three) share the strip, so there are no empty slots. */}
        <View style={[styles.creatorStrip, { backgroundColor: niche.field }]}>
          {photos.map((src, i) => (
            <View key={i} style={styles.creatorPhoto}>
              <Image source={src} contentFit="cover" style={StyleSheet.absoluteFill} />
            </View>
          ))}
        </View>
        <View style={styles.creatorBody}>
          <View style={styles.creatorAvatar}>
            <Avatar user={user} size={46} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={[styles.creatorName, { color: colors.text }]} numberOfLines={1}>{user.displayName}</Text>
            <Badges user={user} size={14} />
          </View>
          <Text style={[styles.creatorMeta, { color: colors.textMuted }]} numberOfLines={1}>{user.username} · {niche.label}</Text>
          {line ? <Text style={[styles.creatorLine, { color: colors.text }]} numberOfLines={2}>“{line}”</Text> : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: following }}
        accessibilityLabel={following ? `Following ${user.username}` : `Follow ${user.username}`}
        onPress={() => actions.toggleFollow(user.id)}
        style={({ pressed }) => [styles.creatorFollow, following ? { borderWidth: 1.5, borderColor: niche.ink } : { backgroundColor: niche.ink }, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <Text style={[styles.creatorFollowText, { color: following ? niche.ink : '#FFFFFF' }]}>{following ? 'Following' : 'Follow'}</Text>
      </Pressable>
    </View>
  );
}

/** From the shops, new look: a cream card with the photo, a Digital / Ships tag, serif title, seller and price. */
export function ShopCard({ listing }: { listing: Listing }) {
  const router = useRouter();
  const { usersById } = useStore();
  const niche = useNiches()[listing.niche];
  const photo = listingPhoto(listing);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${formatPrice(listing.priceCents)}, from ${usersById[listing.sellerId]?.username ?? 'a seller'}`}
      onPress={() => router.push({ pathname: '/shop/[id]', params: { id: listing.id } })}
      style={({ pressed }) => [styles.shopCard, { shadowColor: niche.ink, borderColor: niche.second }, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <View style={styles.shopClip}>
        <View style={[styles.shopPhoto, { backgroundColor: listing.mediaColor }]}>
          {photo ? <Image source={photo} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
          <View style={styles.shopTag}>
            <Text style={[styles.shopTagText, { color: niche.ink }]}>{listing.format === 'digital' ? 'Digital download' : 'Ships to you'}</Text>
          </View>
        </View>
        <View style={styles.shopText}>
          <Text style={[styles.shopTitle, { color: niche.ink }]} numberOfLines={2}>{listing.title}</Text>
          <View style={styles.shopFoot}>
            <Text style={[styles.shopSeller, { color: colors.textMuted }]} numberOfLines={1}>{usersById[listing.sellerId]?.username}</Text>
            <Text style={[styles.shopPrice, { color: niche.ink }]}>{formatPrice(listing.priceCents)}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  band: { marginHorizontal: 14, marginBottom: 12, borderRadius: 24, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, ...CARD_SHADOW, shadowOpacity: 0.14 },
  bandTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bandMore: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  bandMoreText: { fontSize: 13, fontWeight: '700' },
  bandPhotos: { flexDirection: 'row', gap: 8, marginTop: 10 },
  bandPhoto: { flex: 1, height: 84, borderRadius: 12, overflow: 'hidden' },
  bandSoon: { fontSize: 13, fontWeight: '700', marginTop: 8 },
  creator: { width: 232, borderRadius: 22, borderWidth: 2, backgroundColor: colors.card, overflow: 'visible', ...CARD_SHADOW, shadowOpacity: 0.14 },
  creatorStrip: { flexDirection: 'row', gap: 2, height: 96, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' },
  creatorPhoto: { flex: 1 },
  creatorBody: { paddingHorizontal: 14, marginTop: -24 },
  creatorAvatar: { alignSelf: 'flex-start', borderRadius: 26, borderWidth: 3, borderColor: colors.card, marginBottom: 6 },
  creatorName: { fontFamily: fonts.display, fontSize: 22, lineHeight: 24, flexShrink: 1 },
  creatorMeta: { fontSize: 12, marginTop: 2 },
  creatorLine: { fontFamily: fonts.displayItalic, fontSize: 16, lineHeight: 19, marginTop: 6 },
  creatorFollow: { margin: 14, marginTop: 12, minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  creatorFollowText: { fontSize: 14, fontWeight: '600' },
  shopCard: { width: 168, borderRadius: 20, borderWidth: 2, backgroundColor: colors.card, ...CARD_SHADOW, shadowOpacity: 0.14 },
  shopClip: { borderRadius: 18, overflow: 'hidden' },
  shopPhoto: { height: 150 },
  shopTag: { position: 'absolute', left: 8, top: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.94)' },
  shopTagText: { fontSize: 11, fontWeight: '700' },
  shopText: { paddingHorizontal: 12, paddingTop: 9, paddingBottom: 12 },
  shopTitle: { fontFamily: fonts.display, fontSize: 18, lineHeight: 20 },
  shopFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 6, marginTop: 6 },
  shopSeller: { fontSize: 12, flexShrink: 1 },
  shopPrice: { fontSize: 15, fontWeight: '700' },
  endCard: { marginHorizontal: 14, marginTop: 30, paddingVertical: 22, paddingHorizontal: 18, borderRadius: 24, backgroundColor: colors.card, gap: 4, alignItems: 'center', ...CARD_SHADOW, shadowOpacity: 0.12 },
  center: { textAlign: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 54, borderRadius: 27, paddingLeft: 18, paddingRight: 12, backgroundColor: '#FFFFFF' },
  searchCompact: { height: 50, borderRadius: 25, paddingLeft: 16 },
  searchShadow: { shadowColor: '#1F1A14', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 3 },
  searchInput: { flex: 1, minWidth: 0, height: '100%', paddingVertical: 0 },
  clear: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: 16, lineHeight: 18, fontWeight: '600' },
  back: { minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', paddingRight: 10 },
  backText: { fontSize: 15, fontWeight: '600' },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 20, gap: 12 },
  section: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: -0.3, flexShrink: 1 },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  end: { marginHorizontal: 20, marginTop: 30, paddingTop: 16, borderTopWidth: 1, gap: 4 },
  endTitle: { fontFamily: fonts.displayItalic, fontSize: 26, lineHeight: 29 },
  endBody: { fontSize: 14, lineHeight: 20 },
  collage: { height: 146, borderWidth: 3, borderRadius: 18, overflow: 'hidden', flexDirection: 'row', gap: 2 },
  soon: { height: 146, borderWidth: 3, borderStyle: 'dashed', borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  soonText: { fontSize: 14, fontWeight: '700' },
  cardName: { fontFamily: fonts.displayItalic, fontSize: 24, lineHeight: 26 },
  cardSub: { fontSize: 12, marginTop: -4 },
  railFrame: { height: 200, borderWidth: 3, borderRadius: 18, overflow: 'hidden' },
  shopFrame: { height: 150, borderWidth: 3, borderRadius: 18, overflow: 'hidden' },
  tileTitle: { fontSize: 14, fontWeight: '600', lineHeight: 18, marginTop: 7, paddingHorizontal: 2 },
  tileSub: { fontSize: 12, marginTop: 2, paddingHorizontal: 2 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1 },
  personMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TOUCH },
  personName: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  personSub: { fontSize: 13, marginTop: 1 },
  personSerif: { fontFamily: fonts.displayItalic, fontSize: 17, lineHeight: 21, marginTop: 1 },
  personThumb: { width: 64, height: 64, borderRadius: 12 },
  follow: { minHeight: 36, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  followText: { fontSize: 14, fontWeight: '700' },
});
