import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/api.dart';
import '../../core/errors.dart';
import '../../core/taxonomy.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'agency_listing.dart';
import 'my_listings_controller.dart';

class ListingFormScreen extends ConsumerStatefulWidget {
  const ListingFormScreen({super.key, this.existing});
  final AgencyListing? existing;
  static const String path = '/listing-form';

  @override
  ConsumerState<ListingFormScreen> createState() => _ListingFormScreenState();
}

class _ListingFormScreenState extends ConsumerState<ListingFormScreen> {
  final _picker = ImagePicker();
  final _title = TextEditingController();
  final _desc = TextEditingController();
  final _price = TextEditingController();
  final _area = TextEditingController();
  final _city = TextEditingController(text: 'بغداد');
  final _ownerName = TextEditingController();
  final _ownerPhone = TextEditingController();

  // Type & district are chosen from the admin-managed taxonomy (see build()),
  // so every listing uses a canonical value the seeker can filter on.
  String _district = '';
  String _type = 'شقة';
  String _purpose = 'sale';
  String _currency = 'IQD';
  int _beds = 0;
  int _baths = 0;
  final List<String> _images = [];
  bool _saving = false;
  bool _uploading = false;

  bool get _isEdit => widget.existing != null;

  @override
  void initState() {
    super.initState();
    final l = widget.existing;
    if (l != null) {
      _title.text = l.titleAr;
      _desc.text = l.descriptionAr;
      _price.text = l.priceAmount.toString();
      _area.text = l.areaSize.toString();
      _district = l.districtAr;
      _city.text = l.cityAr;
      _ownerName.text = l.ownerName ?? '';
      _ownerPhone.text = l.ownerPhone ?? '';
      _type = l.propertyTypeAr;
      _purpose = l.purpose;
      _currency = l.priceCurrency;
      _beds = l.bedrooms;
      _baths = l.bathrooms;
      _images.addAll(l.images);
    }
  }

  @override
  void dispose() {
    for (final c in [
      _title,
      _desc,
      _price,
      _area,
      _city,
      _ownerName,
      _ownerPhone,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _addPhoto(ImageSource source) async {
    final shot = await _picker.pickImage(source: source, imageQuality: 90);
    if (shot == null) return;
    setState(() => _uploading = true);
    try {
      final url = await ref
          .read(myListingsProvider.notifier)
          .uploadPhoto(File(shot.path));
      setState(() => _images.add(url));
    } on ApiException catch (e) {
      _snack(errorText(e));
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _save() async {
    final price = num.tryParse(_price.text.trim()) ?? 0;
    final area = int.tryParse(_area.text.trim()) ?? 0;
    if (_title.text.trim().isEmpty || _district.trim().isEmpty || area <= 0) {
      _snack('أكمل العنوان والمنطقة والمساحة');
      return;
    }
    setState(() => _saving = true);
    try {
      await ref.read(myListingsProvider.notifier).save({
        'titleAr': _title.text.trim(),
        'descriptionAr': _desc.text.trim(),
        'propertyTypeAr': _type,
        'purpose': _purpose,
        'priceAmount': price,
        'priceCurrency': _currency,
        'bedrooms': _beds,
        'bathrooms': _baths,
        'areaSize': area,
        'districtAr': _district.trim(),
        'cityAr': _city.text.trim().isEmpty ? 'بغداد' : _city.text.trim(),
        'ownerName': _ownerName.text.trim().isEmpty
            ? null
            : _ownerName.text.trim(),
        'ownerPhone': _ownerPhone.text.trim().isEmpty
            ? null
            : _ownerPhone.text.trim(),
        'images': _images,
      }, id: widget.existing?.id);
      if (!mounted) return;
      _snack('تم الحفظ');
      context.pop();
    } on ApiException catch (e) {
      _snack(errorText(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _snack(String m) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(m)));

  @override
  Widget build(BuildContext context) {
    final tax = ref.watch(taxonomyProvider).asData?.value ?? Taxonomy.fallback;
    // Ensure the current value is always a valid dropdown item — covers an edit
    // of a legacy listing whose type/district predates the taxonomy.
    final types = <String>[...tax.propertyTypes];
    if (!types.contains(_type)) types.insert(0, _type);
    final districts = <String>[...tax.districts];
    if (_district.isNotEmpty && !districts.contains(_district)) {
      districts.insert(0, _district);
    }
    // Default a new listing to the first district so the shown value and the
    // saved value agree without the agent having to open the dropdown.
    if (_district.isEmpty && districts.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _district.isEmpty) {
          setState(() => _district = districts.first);
        }
      });
    }

    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: Text(_isEdit ? 'تعديل عقار' : 'إضافة عقار'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(Tokens.sLg),
        children: [
          _label('العنوان'),
          _field(_title),
          _label('الوصف'),
          _field(_desc, maxLines: 3),
          Row(
            children: [
              Expanded(
                child: _dropdown(
                  'النوع',
                  _type,
                  types,
                  (v) => setState(() => _type = v),
                ),
              ),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: _dropdown(
                  'الغرض',
                  _purpose,
                  const ['sale', 'rent'],
                  (v) => setState(() => _purpose = v),
                  labels: const {'sale': 'للبيع', 'rent': 'للإيجار'},
                ),
              ),
            ],
          ),
          Row(
            children: [
              Expanded(
                flex: 2,
                child: _field(_price, label: 'السعر', number: true),
              ),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: _dropdown('العملة', _currency, const [
                  'IQD',
                  'USD',
                ], (v) => setState(() => _currency = v)),
              ),
            ],
          ),
          Row(
            children: [
              Expanded(
                child: _stepper(
                  'غرف النوم',
                  _beds,
                  (v) => setState(() => _beds = v),
                ),
              ),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: _stepper(
                  'الحمّامات',
                  _baths,
                  (v) => setState(() => _baths = v),
                ),
              ),
            ],
          ),
          Row(
            children: [
              Expanded(
                child: _field(_area, label: 'المساحة (م²)', number: true),
              ),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: _dropdown(
                  'المنطقة',
                  _district.isEmpty ? districts.first : _district,
                  districts,
                  (v) => setState(() => _district = v),
                ),
              ),
            ],
          ),
          _label('صور العقار'),
          _photos(),
          const SizedBox(height: Tokens.sLg),
          _label('بيانات المالك (خاصة، لا تُنشر)'),
          _field(_ownerName, label: 'اسم المالك'),
          _field(_ownerPhone, label: 'هاتف المالك', number: true),
          const SizedBox(height: Tokens.s2xl),
          FilledButton(
            onPressed: _saving ? null : _save,
            style: FilledButton.styleFrom(
              backgroundColor: Tokens.petrol,
              foregroundColor: Colors.white,
              minimumSize: const Size.fromHeight(52),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(Tokens.radiusFull),
              ),
            ),
            child: _saving
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : const Text('حفظ'),
          ),
        ],
      ),
    );
  }

  Widget _photos() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (_images.isNotEmpty)
          Wrap(
            spacing: Tokens.sSm,
            runSpacing: Tokens.sSm,
            children: [
              for (var i = 0; i < _images.length; i++)
                SizedBox(
                  width: 88,
                  height: 88,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(Tokens.radiusS),
                        child: Image.network(_images[i], fit: BoxFit.cover),
                      ),
                      PositionedDirectional(
                        top: 2,
                        end: 2,
                        child: GestureDetector(
                          onTap: () => setState(() => _images.removeAt(i)),
                          child: const CircleAvatar(
                            radius: 11,
                            backgroundColor: Colors.black54,
                            child: Icon(
                              Icons.close,
                              size: 13,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        const SizedBox(height: Tokens.sSm),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _uploading
                    ? null
                    : () => _addPhoto(ImageSource.camera),
                icon: const Icon(AppIcons.camera, size: 18),
                label: const Text('كاميرا'),
              ),
            ),
            const SizedBox(width: Tokens.sSm),
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _uploading
                    ? null
                    : () => _addPhoto(ImageSource.gallery),
                icon: const Icon(Icons.photo_library_outlined, size: 18),
                label: const Text('المعرض'),
              ),
            ),
          ],
        ),
        if (_uploading)
          const Padding(
            padding: EdgeInsets.only(top: Tokens.sSm),
            child: LinearProgressIndicator(color: Tokens.petrol),
          ),
      ],
    );
  }

  Widget _label(String t) => Padding(
    padding: const EdgeInsets.only(top: Tokens.sMd, bottom: Tokens.sXs),
    child: Text(
      t,
      style: AppText.caption.copyWith(fontWeight: FontWeight.w700),
    ),
  );

  Widget _field(
    TextEditingController c, {
    String? label,
    int maxLines = 1,
    bool number = false,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tokens.sXs),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (label != null) _label(label),
          TextField(
            controller: c,
            maxLines: maxLines,
            keyboardType: number ? TextInputType.number : TextInputType.text,
            textDirection: number ? TextDirection.ltr : null,
            inputFormatters: number
                ? [FilteringTextInputFormatter.digitsOnly]
                : null,
            decoration: InputDecoration(
              filled: true,
              fillColor: Tokens.surface,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(Tokens.radiusM),
                borderSide: const BorderSide(color: Tokens.line),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _dropdown(
    String label,
    String value,
    List<String> options,
    ValueChanged<String> onChanged, {
    Map<String, String>? labels,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _label(label),
        DropdownButtonFormField<String>(
          initialValue: value,
          isExpanded: true,
          decoration: InputDecoration(
            filled: true,
            fillColor: Tokens.surface,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(Tokens.radiusM),
              borderSide: const BorderSide(color: Tokens.line),
            ),
          ),
          items: [
            for (final o in options)
              DropdownMenuItem(value: o, child: Text(labels?[o] ?? o)),
          ],
          onChanged: (v) => v != null ? onChanged(v) : null,
        ),
      ],
    );
  }

  Widget _stepper(String label, int value, ValueChanged<int> onChanged) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _label(label),
        Container(
          decoration: BoxDecoration(
            color: Tokens.surface,
            borderRadius: BorderRadius.circular(Tokens.radiusM),
            border: Border.all(color: Tokens.line),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              IconButton(
                onPressed: value > 0 ? () => onChanged(value - 1) : null,
                icon: const Icon(Icons.remove),
              ),
              Text('$value', style: AppText.body),
              IconButton(
                onPressed: () => onChanged(value + 1),
                icon: const Icon(Icons.add),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
