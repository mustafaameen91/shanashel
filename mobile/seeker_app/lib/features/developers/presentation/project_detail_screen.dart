import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../core/units/area_unit.dart';
import '../../../core/units/unit_controller.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/price_text.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../data/inventory_provider.dart';
import '../domain/inventory.dart';
import '../../../shared/widgets/sub_page_header.dart';
import '../../../shared/widgets/skeleton.dart';

/// Project inventory browser (Task 17): payment plans + buildings → units.
class ProjectDetailScreen extends ConsumerWidget {
  const ProjectDetailScreen({super.key, required this.projectId});

  final String projectId;
  static const String path = '/project';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final async = ref.watch(projectInventoryProvider(projectId));
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: SubPageHeader(title: async.asData?.value.nameAr ?? ''),
      body: async.when(
        loading: () => const PageSkeleton(hero: true, rows: 3),
        error: (_, _) => EmptyState(
          icon: AppIcons.error,
          title: l.loadErrorTitle,
          message: l.loadErrorMsg,
          actionLabel: l.retry,
          onAction: () => ref.invalidate(projectInventoryProvider(projectId)),
        ),
        data: (p) => _Body(project: p),
      ),
    );
  }
}

class _Body extends ConsumerWidget {
  const _Body({required this.project});
  final ProjectInventory project;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final unit = ref.watch(unitProvider);
    final hasInventory = project.buildings.any((b) => b.units.isNotEmpty);

    return ListView(
      padding: const EdgeInsets.only(bottom: Tokens.s3xl),
      children: [
        if (project.imageUrl.isNotEmpty)
          AspectRatio(
            aspectRatio: 16 / 9,
            child: Image.network(
              project.imageUrl,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => Container(color: Tokens.line),
            ),
          ),
        Padding(
          padding: const EdgeInsets.all(Tokens.sLg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(project.nameAr, style: AppText.displayS),
              const SizedBox(height: Tokens.sXs),
              Row(
                children: [
                  const Icon(AppIcons.location, size: 16, color: Tokens.slate),
                  const SizedBox(width: Tokens.sXs),
                  Text(
                    project.districtAr,
                    style: AppText.body.copyWith(color: Tokens.slate),
                  ),
                ],
              ),
              const SizedBox(height: Tokens.sXs),
              Text(
                l.developerByLabel(project.developerNameAr),
                style: AppText.caption.copyWith(color: Tokens.slate),
              ),
            ],
          ),
        ),

        if (project.paymentPlans.isNotEmpty) ...[
          _SectionTitle(l.paymentPlansTitle),
          SizedBox(
            height: 150,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
              itemCount: project.paymentPlans.length,
              separatorBuilder: (_, _) => const SizedBox(width: Tokens.sMd),
              itemBuilder: (_, i) => _PlanCard(plan: project.paymentPlans[i]),
            ),
          ),
        ],

        _SectionTitle(l.buildingsTitle),
        if (!hasInventory)
          Padding(
            padding: const EdgeInsets.all(Tokens.sLg),
            child: EmptyState(
              icon: AppIcons.home,
              title: l.inventoryEmpty,
              message: '',
            ),
          )
        else
          for (var i = 0; i < project.buildings.length; i++)
            _BuildingTile(
              building: project.buildings[i],
              project: project,
              unit: unit,
              initiallyExpanded: i == 0,
            ),
      ],
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.title);
  final String title;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(
      Tokens.sLg,
      Tokens.sLg,
      Tokens.sLg,
      Tokens.sMd,
    ),
    child: Text(title, style: AppText.title),
  );
}

class _PlanCard extends StatelessWidget {
  const _PlanCard({required this.plan});
  final PaymentPlan plan;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Container(
      width: 230,
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        border: Border.all(color: Tokens.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            plan.nameAr,
            style: AppText.body.copyWith(fontWeight: FontWeight.w700),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: Tokens.sSm),
          Wrap(
            spacing: Tokens.sSm,
            runSpacing: Tokens.sXs,
            children: [
              _pill(l.downPaymentLabel(Fmt.number(plan.downPaymentPct))),
              _pill(l.monthsLabel(Fmt.number(plan.months))),
            ],
          ),
          if (plan.noteAr != null && plan.noteAr!.isNotEmpty) ...[
            const SizedBox(height: Tokens.sSm),
            Flexible(
              child: Text(
                plan.noteAr!,
                style: AppText.caption.copyWith(color: Tokens.slate),
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _pill(String text) => Container(
    padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 3),
    decoration: BoxDecoration(
      color: Tokens.petrol.withValues(alpha: 0.10),
      borderRadius: BorderRadius.circular(Tokens.radiusFull),
    ),
    child: Text(
      text,
      style: AppText.caption.copyWith(
        color: Tokens.petrol,
        fontWeight: FontWeight.w700,
      ),
    ),
  );
}

class _BuildingTile extends StatelessWidget {
  const _BuildingTile({
    required this.building,
    required this.project,
    required this.unit,
    required this.initiallyExpanded,
  });
  final Building building;
  final ProjectInventory project;
  final AreaUnit unit;
  final bool initiallyExpanded;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Theme(
      data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
      child: Container(
        margin: const EdgeInsets.fromLTRB(
          Tokens.sLg,
          0,
          Tokens.sLg,
          Tokens.sMd,
        ),
        decoration: BoxDecoration(
          color: Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          border: Border.all(color: Tokens.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: ExpansionTile(
          initiallyExpanded: initiallyExpanded,
          shape: const RoundedRectangleBorder(),
          collapsedShape: const RoundedRectangleBorder(),
          leading: const Icon(AppIcons.agency, color: Tokens.petrol),
          title: Text(
            building.nameAr,
            style: AppText.body.copyWith(fontWeight: FontWeight.w700),
          ),
          subtitle: Text(
            l.buildingUnitsLabel(
              Fmt.number(building.availableCount),
              Fmt.number(building.units.length),
            ),
            style: AppText.caption.copyWith(color: Tokens.slate),
          ),
          childrenPadding: const EdgeInsets.fromLTRB(
            Tokens.sMd,
            0,
            Tokens.sMd,
            Tokens.sMd,
          ),
          children: [
            for (final u in building.units)
              _UnitRow(
                unit: u,
                plan: project.planById(u.paymentPlanId),
                areaUnit: unit,
              ),
          ],
        ),
      ),
    );
  }
}

class _UnitRow extends StatelessWidget {
  const _UnitRow({
    required this.unit,
    required this.plan,
    required this.areaUnit,
  });
  final Unit unit;
  final PaymentPlan? plan;
  final AreaUnit areaUnit;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final showPlan = plan != null && unit.status == UnitStatus.available;
    return Container(
      margin: const EdgeInsets.only(top: Tokens.sSm),
      padding: const EdgeInsets.all(Tokens.sMd),
      decoration: BoxDecoration(
        color: Tokens.paper,
        borderRadius: BorderRadius.circular(Tokens.radiusS),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(
                unit.code,
                style: AppText.body.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(width: Tokens.sSm),
              Text(
                l.floorLabel(Fmt.number(unit.floor)),
                style: AppText.caption.copyWith(color: Tokens.slate),
              ),
              const Spacer(),
              _statusChip(context, unit.status),
            ],
          ),
          const SizedBox(height: Tokens.sSm),
          Wrap(
            spacing: Tokens.sMd,
            runSpacing: Tokens.sXs,
            children: [
              _spec(AppIcons.propertyType, unit.propertyTypeAr),
              _spec(AppIcons.area, areaLabel(l, unit.areaSize, areaUnit)),
              if (unit.bedrooms > 0)
                _spec(AppIcons.bed, Fmt.number(unit.bedrooms)),
            ],
          ),
          const SizedBox(height: Tokens.sSm),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: PriceText(
                  amount: unit.priceAmount,
                  currency: unit.priceCurrency,
                  style: AppText.bodyL.copyWith(
                    color: Tokens.petrol,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              if (showPlan)
                Flexible(
                  child: Text(
                    '${l.monthlyLabel}: ${Fmt.price(plan!.monthlyFor(unit.priceAmount).round(), unit.priceCurrency)}',
                    style: AppText.caption.copyWith(
                      color: Tokens.slate,
                      fontWeight: FontWeight.w600,
                    ),
                    textAlign: TextAlign.end,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _spec(IconData icon, String label) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Icon(icon, size: 14, color: Tokens.slate),
      const SizedBox(width: 3),
      Text(label, style: AppText.caption),
    ],
  );

  Widget _statusChip(BuildContext context, UnitStatus status) {
    final l = context.l10n;
    final (Color bg, Color fg, String label) = switch (status) {
      UnitStatus.available => (
        Tokens.gain.withValues(alpha: 0.12),
        Tokens.gain,
        l.unitAvailable,
      ),
      UnitStatus.reserved => (
        Tokens.slate.withValues(alpha: 0.14),
        Tokens.slate,
        l.unitReserved,
      ),
      UnitStatus.sold => (
        Tokens.ink.withValues(alpha: 0.08),
        Tokens.slate,
        l.unitSold,
      ),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 2),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
      ),
      child: Text(
        label,
        style: AppText.caption.copyWith(color: fg, fontWeight: FontWeight.w700),
      ),
    );
  }
}
