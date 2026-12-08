import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/contact.dart';
import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/glass.dart';
import '../../../shared/widgets/listing_card.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_shadows.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../enquiries/controller/enquiries_controller.dart';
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
      bottomNavigationBar: detailAsync.maybeWhen(
        data: (_) => const _ContactBar(),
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
        const SizedBox(height: Tokens.sLg),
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
          const SizedBox(height: Tokens.sLg),
        ],
      ],
    );
  }

  void _contact(
    BuildContext context,
    WidgetRef ref,
    String id,
    EnquiryChannel channel,
  ) {
    ref.read(enquiriesProvider.notifier).add(listingId: id, channel: channel);
    if (channel == EnquiryChannel.call) {
      Contact.call(context);
    } else {
      Contact.whatsapp(context);
    }
  }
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
              padding: EdgeInsets.all(Tokens.sMd),
              child: Icon(AppIcons.back, size: 22, color: Tokens.ink),
            ),
          ),
          Expanded(
            child: Text(
              title,
              textAlign: TextAlign.center,
              style: AppText.title,
            ),
          ),
          const SizedBox(width: 46),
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
        borderRadius: BorderRadius.circular(Tokens.radiusM),
      ),
      child: Column(
        children: [
          SizedBox(
            width: 96,
            height: 96,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                CircleAvatar(
                  radius: 48,
                  backgroundColor: Tokens.line,
                  backgroundImage: NetworkImage(broker.imageUrl),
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
          const SizedBox(height: Tokens.sMd),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(AppIcons.star, fill: 1, size: 16, color: Tokens.brass),
              const SizedBox(width: Tokens.sXs),
              Text(
                '${Fmt.number(broker.rating)}  (${l.reviewsCount(Fmt.number(broker.reviews))})',
                style: AppText.body,
              ),
            ],
          ),
          const SizedBox(height: Tokens.sSm),
          Text(
            '${l.agentLanguages}: ${l.agentLanguagesValue}',
            style: AppText.caption,
          ),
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
        const SizedBox(width: Tokens.sMd),
        Expanded(
          child: _tile(Fmt.number(broker.reviews), l.brokerReviewsLabel),
        ),
      ],
    );
  }

  Widget _tile(String value, String label) => Container(
    padding: const EdgeInsets.symmetric(vertical: Tokens.sLg),
    decoration: BoxDecoration(
      color: Tokens.surface,
      borderRadius: BorderRadius.circular(Tokens.radiusM),
    ),
    child: Column(
      children: [
        Text(value, style: AppText.title.copyWith(color: Tokens.petrol)),
        Text(label, style: AppText.caption),
      ],
    ),
  );
}

class _ContactBar extends StatelessWidget {
  const _ContactBar();

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Container(
      decoration: BoxDecoration(
        color: Tokens.surface,
        boxShadow: AppShadows.float,
      ),
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sMd,
        Tokens.sLg,
        Tokens.sMd,
      ),
      child: SafeArea(
        top: false,
        child: Row(
          children: [
            Expanded(
              child: _btn(
                AppIcons.call,
                l.call,
                Tokens.petrol,
                () => Contact.call(context),
              ),
            ),
            const SizedBox(width: Tokens.sMd),
            Expanded(
              child: _btn(
                AppIcons.whatsapp,
                l.whatsapp,
                Tokens.gain,
                () => Contact.whatsapp(context),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _btn(IconData icon, String label, Color color, VoidCallback onTap) {
    return Material(
      color: color,
      borderRadius: BorderRadius.circular(Tokens.radiusFull),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, color: Colors.white, size: 20),
              const SizedBox(width: Tokens.sSm),
              Text(
                label,
                style: AppText.bodyL.copyWith(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
