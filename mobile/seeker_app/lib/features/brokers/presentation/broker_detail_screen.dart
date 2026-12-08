import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/glass.dart';
import '../../../shared/widgets/listing_card.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_shadows.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../../shared/widgets/gradient_button.dart';
import '../../agency/presentation/agency_screen.dart';
import '../../enquiries/contact_listing.dart';
import '../../enquiries/domain/enquiry.dart';
import '../../listing_detail/presentation/listing_detail_screen.dart';
import '../../saved/controller/favourites_controller.dart';
import '../controller/brokers_controller.dart';
import '../data/brokers_repository.dart';
import '../domain/broker.dart';

/// Broker profile: header, stats, and the broker's properties.
class BrokerDetailScreen extends ConsumerWidget {
  const BrokerDetailScreen({super.key, required this.brokerId, this.broker});

  final String brokerId;
  final Broker? broker;

  static const String path = '/broker';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final detailAsync = ref.watch(brokerDetailProvider(brokerId));

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _TopBar(title: l.brokerProfileTitle),
            Expanded(
              child: detailAsync.when(
                data: (detail) => _content(context, ref, detail),
                loading: () => const Center(
                  child: CircularProgressIndicator(color: Tokens.petrol),
                ),
                error: (_, _) => EmptyState(
                  icon: AppIcons.error,
                  title: l.loadErrorTitle,
                  message: l.loadErrorMsg,
                  actionLabel: l.retry,
                  onAction: () =>
                      ref.invalidate(brokerDetailProvider(brokerId)),
                ),
              ),
            ),
          ],
        ),
      ),
      // Brokers have no public number (contact is per listing, as a tracked
      // lead), so the bar leads to their agency's page.
      bottomNavigationBar: detailAsync.maybeWhen(
        data: (d) => d.broker.agencyId == null
            ? null
            : _AgencyBar(agencyId: d.broker.agencyId!, name: d.broker.agencyAr),
        orElse: () => null,
      ),
    );
  }

  Widget _content(BuildContext context, WidgetRef ref, BrokerDetail detail) {
    final l = context.l10n;
    final b = detail.broker;
    final listings = detail.listings;
    final favouriteIds = ref.watch(favouritesProvider);

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sSm,
        Tokens.sLg,
        Tokens.s3xl,
      ),
      children: [
        _Header(broker: b),
        const SizedBox(height: Tokens.sLg),
        _StatsRow(broker: b),
        const SizedBox(height: Tokens.s2xl),
        Text(l.brokerPropertiesTitle, style: AppText.title),
        const SizedBox(height: Tokens.sXs),
        Text(
          l.brokerPropertiesCount(Fmt.number(listings.length)),
          style: AppText.caption,
        ),
        const SizedBox(height: Tokens.sMd),
        for (final listing in listings) ...[
          ListingCard(
            listing: listing,
            isFavourite: favouriteIds.contains(listing.id),
            onTap: () => context.push(
              '${ListingDetailScreen.path}/${listing.id}',
              extra: listing,
            ),
            onFavourite: () =>
                ref.read(favouritesProvider.notifier).toggle(listing.id),
            onCall: () =>
                _contact(context, ref, listing.id, EnquiryChannel.call),
            onWhatsapp: () =>
                _contact(context, ref, listing.id, EnquiryChannel.whatsapp),
          ),
          const SizedBox(height: Tokens.sXs),
        ],
      ],
    );
  }

  void _contact(
    BuildContext context,
    WidgetRef ref,
    String id,
    EnquiryChannel channel,
  ) => contactListing(context, ref, id, channel);
}

class _TopBar extends StatelessWidget {
  const _TopBar({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sSm,
        Tokens.sLg,
        Tokens.sSm,
      ),
      child: Row(
        children: [
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => Navigator.of(context).maybePop(),
            child: const GlassSurface(
              circle: true,
              padding: EdgeInsets.all(Tokens.sSm + 2),
              child: Icon(AppIcons.back, size: 20, color: Tokens.ink),
            ),
          ),
          Expanded(
            child: Text(
              title,
              textAlign: TextAlign.center,
              style: AppText.title,
            ),
          ),
          const SizedBox(width: 40),
        ],
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.broker});
  final Broker broker;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusL),
        boxShadow: AppShadows.card,
      ),
      child: Column(
        children: [
          SizedBox(
            width: 76,
            height: 76,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                CircleAvatar(
                  radius: 38,
                  backgroundColor: Tokens.line,
                  backgroundImage: broker.imageUrl.isEmpty
                      ? null
                      : NetworkImage(broker.imageUrl),
                ),
                if (broker.isSuperAgent)
                  PositionedDirectional(
                    bottom: 0,
                    end: 0,
                    child: Container(
                      padding: const EdgeInsets.all(5),
                      decoration: const BoxDecoration(
                        color: Tokens.petrol,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        AppIcons.star,
                        fill: 1,
                        size: 16,
                        color: Colors.white,
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: Tokens.sMd),
          Text(
            broker.name,
            style: AppText.displayS,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: Tokens.sXs),
          Text(broker.agencyAr, style: AppText.caption),
          // Ratings are hidden until the API carries them (0 today); the
          // old hardcoded languages line is gone (no such field).
          if (broker.hasRating) ...[
            const SizedBox(height: Tokens.sSm),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(
                  AppIcons.star,
                  fill: 1,
                  size: 16,
                  color: Tokens.amber,
                ),
                const SizedBox(width: Tokens.sXs),
                Text(
                  '${Fmt.number(broker.rating)}  (${l.reviewsCount(Fmt.number(broker.reviews))})',
                  style: AppText.caption,
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _StatsRow extends StatelessWidget {
  const _StatsRow({required this.broker});
  final Broker broker;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Row(
      children: [
        Expanded(
          child: _tile(Fmt.number(broker.listings), l.brokerListingsLabel),
        ),
        const SizedBox(width: Tokens.sMd),
        Expanded(child: _tile(Fmt.number(broker.deals), l.agentDeals)),
        if (broker.hasRating) ...[
          const SizedBox(width: Tokens.sMd),
          Expanded(
            child: _tile(Fmt.number(broker.reviews), l.brokerReviewsLabel),
          ),
        ],
      ],
    );
  }

  Widget _tile(String value, String label) => Container(
    padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
    decoration: BoxDecoration(
      color: Tokens.surface,
      borderRadius: BorderRadius.circular(Tokens.radiusL),
      boxShadow: AppShadows.card,
    ),
    child: Column(
      children: [
        Text(value, style: AppText.title.copyWith(color: Tokens.petrolDeep)),
        Text(label, style: AppText.caption),
      ],
    ),
  );
}

/// The broker works for an agency; contact happens per listing (tracked
/// lead), so the bar leads to the agency page rather than a raw number.
class _AgencyBar extends StatelessWidget {
  const _AgencyBar({required this.agencyId, required this.name});
  final String agencyId;
  final String name;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Tokens.surface,
        boxShadow: AppShadows.float,
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(Tokens.radiusXl),
        ),
      ),
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sMd,
        Tokens.sLg,
        Tokens.sSm,
      ),
      child: SafeArea(
        top: false,
        child: GradientButton(
          label: context.l10n.agencyViewListings,
          icon: AppIcons.agencyStore,
          onPressed: () =>
              context.push('${AgencyScreen.path}/$agencyId', extra: name),
        ),
      ),
    );
  }
}
