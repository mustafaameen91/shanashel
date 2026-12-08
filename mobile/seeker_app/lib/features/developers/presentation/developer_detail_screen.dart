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
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../../shared/widgets/agency_logo.dart';
import '../../../shared/widgets/verification_seal.dart';
import '../../../theme/app_shadows.dart';
import '../../enquiries/contact_listing.dart';
import '../../enquiries/domain/enquiry.dart';
import '../../listing_detail/presentation/listing_detail_screen.dart';
import '../../saved/controller/favourites_controller.dart';
import '../controller/developers_controller.dart';
import '../data/developers_repository.dart';
import '../domain/developer.dart';
import 'project_detail_screen.dart';
import 'widgets/project_card.dart';

/// Developer profile: cover, identity, then the developer's projects, then the
/// individual properties on offer.
class DeveloperDetailScreen extends ConsumerWidget {
  const DeveloperDetailScreen({
    super.key,
    required this.developerId,
    this.developer,
  });

  final String developerId;
  final Developer? developer;

  static const String path = '/developer';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final detailAsync = ref.watch(developerDetailProvider(developerId));

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Stack(
        children: [
          detailAsync.when(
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
                  ref.invalidate(developerDetailProvider(developerId)),
            ),
          ),
          // Persistent floating back button.
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(Tokens.sLg),
              child: Align(
                alignment: AlignmentDirectional.topStart,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => Navigator.of(context).maybePop(),
                  child: const GlassSurface(
                    circle: true,
                    padding: EdgeInsets.all(Tokens.sSm + 2),
                    child: Icon(AppIcons.back, size: 20, color: Tokens.ink),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
      // The developer's own published sales line (a company, not an agent);
      // hidden when the developer has none.
      bottomNavigationBar: detailAsync.maybeWhen(
        data: (d) => (d.developer.phone ?? '').isEmpty
            ? null
            : _ContactBar(phone: d.developer.phone!),
        orElse: () => null,
      ),
    );
  }

  Widget _content(BuildContext context, WidgetRef ref, DeveloperDetail detail) {
    final l = context.l10n;
    final d = detail.developer;
    final projects = detail.projects;
    final listings = detail.listings;
    final favouriteIds = ref.watch(favouritesProvider);

    return ListView(
      padding: EdgeInsets.zero,
      children: [
        _Cover(imageUrl: d.coverUrl),
        // Pull the content up over the cover; because it comes after the cover
        // in the list it paints on top (no more hiding behind it).
        Transform.translate(
          offset: const Offset(0, -28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _Header(developer: d),

              // Projects first.
              const SizedBox(height: Tokens.s2xl),
              _SectionTitle(title: l.developerProjectsTitle),
              const SizedBox(height: Tokens.sMd),
              SizedBox(
                height: 232,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
                  itemCount: projects.length,
                  separatorBuilder: (_, _) => const SizedBox(width: Tokens.sMd),
                  itemBuilder: (context, i) => ProjectCard(
                    project: projects[i],
                    onTap: () => context.push(
                      '${ProjectDetailScreen.path}/${projects[i].id}',
                    ),
                  ),
                ),
              ),

              // Then any standalone properties (units live under projects;
              // the section hides when there are none).
              if (listings.isNotEmpty) ...[
                const SizedBox(height: Tokens.s2xl),
                _SectionTitle(
                  title: l.developerPropertiesTitle,
                  subtitle: l.developerPropertiesCount(
                    Fmt.number(listings.length),
                  ),
                ),
                const SizedBox(height: Tokens.sMd),
                for (final listing in listings)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(
                      Tokens.sLg,
                      0,
                      Tokens.sLg,
                      Tokens.sXs,
                    ),
                    child: ListingCard(
                      listing: listing,
                      isFavourite: favouriteIds.contains(listing.id),
                      onTap: () => context.push(
                        '${ListingDetailScreen.path}/${listing.id}',
                        extra: listing,
                      ),
                      onFavourite: () => ref
                          .read(favouritesProvider.notifier)
                          .toggle(listing.id),
                      onCall: () => contactListing(
                        context,
                        ref,
                        listing.id,
                        EnquiryChannel.call,
                      ),
                      onWhatsapp: () => contactListing(
                        context,
                        ref,
                        listing.id,
                        EnquiryChannel.whatsapp,
                      ),
                    ),
                  ),
              ],
              const SizedBox(height: Tokens.s2xl),
            ],
          ),
        ),
      ],
    );
  }
}

class _Cover extends StatelessWidget {
  const _Cover({required this.imageUrl});
  final String imageUrl;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 190,
      width: double.infinity,
      child: Stack(
        fit: StackFit.expand,
        children: [
          Image.network(
            imageUrl,
            fit: BoxFit.cover,
            errorBuilder: (_, _, _) => Container(color: Tokens.petrol),
          ),
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Colors.black45, Colors.transparent, Colors.black26],
                stops: [0, 0.45, 1],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle({required this.title, this.subtitle});
  final String title;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: AppText.title),
          if (subtitle != null) ...[
            const SizedBox(height: Tokens.sXs),
            Text(subtitle!, style: AppText.caption),
          ],
        ],
      ),
    );
  }
}

/// The developer identity card, overlapping the cover.
class _Header extends StatelessWidget {
  const _Header({required this.developer});
  final Developer developer;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusL),
        boxShadow: AppShadows.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              AgencyLogo(
                url: developer.logoUrl,
                name: developer.name,
                size: 52,
              ),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            developer.name,
                            style: AppText.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                    // Verification is brass and only when the API says so
                    // (no developer verification exists yet → not shown).
                    if (developer.isVerified) ...[
                      const SizedBox(height: Tokens.sXs),
                      const VerificationSeal(size: 20, showLabel: true),
                    ],
                    if (developer.hasEstablishedYear) ...[
                      const SizedBox(height: 2),
                      Text(
                        l.developerEstablished(
                          Fmt.iso('${developer.establishedYear}'),
                        ),
                        style: AppText.caption,
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
          if (developer.taglineAr.isNotEmpty) ...[
            const SizedBox(height: Tokens.sMd),
            Text(
              developer.taglineAr,
              style: AppText.body.copyWith(color: Tokens.slate),
            ),
          ],
          const SizedBox(height: Tokens.sLg),
          Row(
            children: [
              Expanded(
                child: _tile(
                  Fmt.number(developer.projects),
                  l.developerProjectsLabel,
                ),
              ),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: _tile(
                  Fmt.number(developer.units),
                  l.developerUnitsLabel,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _tile(String value, String label) => Container(
    padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
    decoration: BoxDecoration(
      color: Tokens.paper,
      borderRadius: BorderRadius.circular(Tokens.radiusM),
    ),
    child: Column(
      children: [
        Text(value, style: AppText.title.copyWith(color: Tokens.petrolDeep)),
        Text(label, style: AppText.caption),
      ],
    ),
  );
}

class _ContactBar extends StatelessWidget {
  const _ContactBar({required this.phone});
  final String phone;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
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
        child: Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: () => Contact.whatsapp(context, phone),
                style: OutlinedButton.styleFrom(foregroundColor: Tokens.gain),
                icon: const Icon(AppIcons.whatsapp, size: 18),
                label: Text(l.whatsapp),
              ),
            ),
            const SizedBox(width: Tokens.sSm),
            Expanded(
              child: FilledButton.icon(
                onPressed: () => Contact.call(context, phone),
                icon: const Icon(AppIcons.call, size: 18),
                label: Text(l.call),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
