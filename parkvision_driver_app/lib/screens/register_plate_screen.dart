import 'package:flutter/material.dart';

import '../models/models.dart';
import '../data/api_client.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';
import '../widgets/vehicle_form.dart';

/// 03 Register plate, opened from Home · rejected ("Edit and resubmit"),
/// Profile ("Edit vehicle") or Profile ("Add another vehicle").
class RegisterPlateScreen extends StatefulWidget {
  const RegisterPlateScreen({super.key, this.vehicle});

  /// When set, the form edits and resubmits this vehicle.
  final Vehicle? vehicle;

  @override
  State<RegisterPlateScreen> createState() => _RegisterPlateScreenState();
}

class _RegisterPlateScreenState extends State<RegisterPlateScreen> {
  late final _plate = TextEditingController(text: widget.vehicle?.plateNumber ?? '');
  late final _makeModel = TextEditingController(text: widget.vehicle?.makeModel ?? '');
  late final _color = TextEditingController(text: widget.vehicle?.color ?? '');
  bool _showErrors = false;

  bool get _editing => widget.vehicle != null;

  bool get _wasRejected => widget.vehicle?.status == VehicleStatus.rejected;

  /// True when the form differs from the saved vehicle.
  bool get _changed {
    final v = widget.vehicle;
    if (v == null) return true;
    return AppState.formatPlate(_plate.text) != v.plateNumber ||
        _makeModel.text.trim() != v.makeModel ||
        _color.text.trim() != v.color;
  }

  /// Unchanged details only make sense to resubmit after a rejection
  /// (asking the admin to look again). Otherwise there is nothing to save.
  bool get _canSubmit => !_editing || _changed || _wasRejected;

  @override
  void initState() {
    super.initState();
    for (final c in [_plate, _makeModel, _color]) {
      c.addListener(_refresh);
    }
  }

  void _refresh() => setState(() {});

  @override
  void dispose() {
    _plate.dispose();
    _makeModel.dispose();
    _color.dispose();
    super.dispose();
  }

  bool _busy = false;
  String? _serverError;

  Future<void> _submit() async {
    FocusScope.of(context).unfocus();
    if (!_canSubmit || _busy) return;
    if (!VehicleForm.isValid(_plate, _makeModel, _color)) {
      setState(() => _showErrors = true);
      return;
    }
    final state = AppScope.read(context);
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    final plate = AppState.formatPlate(_plate.text);
    setState(() {
      _busy = true;
      _serverError = null;
    });
    try {
      if (_editing) {
        await state.editVehicle(
            widget.vehicle!, plate, _makeModel.text.trim(), _color.text.trim());
      } else {
        await state.addVehicle(plate, _makeModel.text.trim(), _color.text.trim());
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _serverError = e.message);
      return;
    } on NetworkException catch (e) {
      if (mounted) setState(() => _serverError = e.message);
      return;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
    navigator.pop();
    messenger.showSnackBar(
      SnackBar(content: Text('$plate sent for approval. We will notify you.')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final entity = AppScope.of(context).userEntity;
    return Scaffold(
      appBar: AppBar(
        title: Text(!_editing
            ? 'Add a vehicle'
            : _wasRejected
                ? 'Edit and resubmit'
                : 'Edit vehicle'),
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(24, 4, 24, 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                        _editing && !_wasRejected ? 'Edit your vehicle' : 'Register your plate',
                        style: AppText.title),
                    const SizedBox(height: 6),
                    const Text(
                        'The gate camera reads this plate. An admin approves it '
                        'before the gate opens for you.',
                        style: AppText.bodyMuted),
                    const SizedBox(height: 14),
                    MessageBanner(
                      tone: MessageTone.info,
                      text: 'Sent to the ParkVision admin. Once approved, '
                          'the plate works at every ${entity.shortName} location.',
                    ),
                    if (_editing && widget.vehicle!.rejectionReason != null) ...[
                      const SizedBox(height: 10),
                      MessageBanner(
                        tone: MessageTone.error,
                        text: 'Rejected: ${widget.vehicle!.rejectionReason}',
                      ),
                    ],
                    if (_editing &&
                        widget.vehicle!.status == VehicleStatus.approved &&
                        _changed) ...[
                      const SizedBox(height: 10),
                      const MessageBanner(
                        tone: MessageTone.warning,
                        text: 'Changing an approved vehicle sends it back for approval. '
                            'The gate will not open for it until the admin approves it again.',
                      ),
                    ],
                    const SizedBox(height: 20),
                    VehicleForm(
                      plate: _plate,
                      makeModel: _makeModel,
                      color: _color,
                      showErrors: _showErrors,
                    ),
                    if (_serverError != null) ...[
                      const SizedBox(height: 12),
                      MessageBanner(tone: MessageTone.error, text: _serverError!),
                    ],
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 8, 24, 16),
              child: FilledButton(
                onPressed: _canSubmit && !_busy ? _submit : null,
                child: Text(!_editing || _wasRejected
                    ? 'Submit for approval'
                    : _changed
                        ? 'Save and resubmit'
                        : 'No changes to save'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
