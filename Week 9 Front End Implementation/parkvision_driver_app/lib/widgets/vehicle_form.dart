import 'package:flutter/material.dart';

import '../state/app_state.dart';
import '../theme/app_theme.dart';
import 'common.dart';

/// Plate preview + plate number + car make/model + colour (screens 03 / 03a).
class VehicleForm extends StatefulWidget {
  const VehicleForm({
    super.key,
    required this.plate,
    required this.makeModel,
    required this.color,
    this.showErrors = false,
    this.plateTakenCheck,
  });

  final TextEditingController plate;
  final TextEditingController makeModel;
  final TextEditingController color;
  final bool showErrors;

  /// Returns true when the (formatted) plate already belongs to someone.
  final bool Function(String plate)? plateTakenCheck;

  /// Validation used by the screens before submitting.
  static String? plateError(String raw, {bool Function(String)? taken}) {
    if (raw.trim().isEmpty) return 'Enter your plate number';
    if (!AppState.isValidPlate(raw)) {
      return 'Plate format not recognised (example: B 123456)';
    }
    if (taken != null && taken(AppState.formatPlate(raw))) {
      return 'This plate is already registered';
    }
    return null;
  }

  static String? makeModelError(String raw) =>
      raw.trim().length < 2 ? 'Enter the car make and model' : null;

  static String? colorError(String raw) =>
      raw.trim().length < 3 ? 'Enter the colour' : null;

  /// True when every field is valid.
  static bool isValid(TextEditingController plate, TextEditingController makeModel,
          TextEditingController color, {bool Function(String)? taken}) =>
      plateError(plate.text, taken: taken) == null &&
      makeModelError(makeModel.text) == null &&
      colorError(color.text) == null;

  @override
  State<VehicleForm> createState() => _VehicleFormState();
}

class _VehicleFormState extends State<VehicleForm> {
  @override
  void initState() {
    super.initState();
    for (final c in [widget.plate, widget.makeModel, widget.color]) {
      c.addListener(_refresh);
    }
  }

  @override
  void dispose() {
    for (final c in [widget.plate, widget.makeModel, widget.color]) {
      c.removeListener(_refresh);
    }
    super.dispose();
  }

  void _refresh() => setState(() {});

  @override
  Widget build(BuildContext context) {
    final raw = widget.plate.text;
    final error = widget.showErrors
        ? VehicleForm.plateError(raw, taken: widget.plateTakenCheck)
        : null;
    final preview = AppState.formatPlate(raw);
    final makeError =
        widget.showErrors ? VehicleForm.makeModelError(widget.makeModel.text) : null;
    final colorError = widget.showErrors ? VehicleForm.colorError(widget.color.text) : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(vertical: 20),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            children: [
              const Text('PLATE PREVIEW', style: AppText.label),
              const SizedBox(height: 12),
              PlateView(preview.isEmpty ? 'B 123456' : preview,
                  large: true, error: error != null),
              if (preview.isEmpty)
                const Padding(
                  padding: EdgeInsets.only(top: 8),
                  child: Text('Example', style: AppText.small),
                ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        const Text('Plate number', style: _label),
        const SizedBox(height: 6),
        TextField(
          controller: widget.plate,
          textCapitalization: TextCapitalization.characters,
          textInputAction: TextInputAction.next,
          style: const TextStyle(
              fontFamily: AppText.plateFamily, fontSize: 16, fontWeight: FontWeight.w600),
          decoration: InputDecoration(
            hintText: 'B 123456',
            errorText: error,
            errorMaxLines: 2,
            helperText: error == null ? 'One letter, then the digits' : null,
          ),
        ),
        const SizedBox(height: 16),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              flex: 3,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Car make and model', style: _label),
                  const SizedBox(height: 6),
                  TextField(
                    controller: widget.makeModel,
                    textCapitalization: TextCapitalization.words,
                    textInputAction: TextInputAction.next,
                    decoration: InputDecoration(
                      hintText: 'Toyota Corolla',
                      errorText: makeError,
                      errorMaxLines: 2,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              flex: 2,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Colour', style: _label),
                  const SizedBox(height: 6),
                  TextField(
                    controller: widget.color,
                    textCapitalization: TextCapitalization.words,
                    decoration: InputDecoration(
                      hintText: 'White',
                      errorText: colorError,
                      errorMaxLines: 2,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ],
    );
  }
}

const _label = TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: AppColors.text);
