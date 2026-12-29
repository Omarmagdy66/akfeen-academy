import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../core/api/api_client.dart';
import '../../core/config/app_config.dart';
import '../../core/data/quran_surahs.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';

class _MushafAyah {
  final int numberInSurah;
  final String text;

  const _MushafAyah({required this.numberInSurah, required this.text});
}

const Map<int, List<_MushafAyah>> _fallbackSurahs = {
  1: [
    _MushafAyah(numberInSurah: 1, text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'),
    _MushafAyah(numberInSurah: 2, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ'),
    _MushafAyah(numberInSurah: 3, text: 'الرَّحْمَٰنِ الرَّحِيمِ'),
    _MushafAyah(numberInSurah: 4, text: 'مَالِكِ يَوْمِ الدِّينِ'),
    _MushafAyah(numberInSurah: 5, text: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ'),
    _MushafAyah(numberInSurah: 6, text: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ'),
    _MushafAyah(
      numberInSurah: 7,
      text: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
    ),
  ],
  112: [
    _MushafAyah(numberInSurah: 1, text: 'قُلْ هُوَ اللَّهُ أَحَدٌ'),
    _MushafAyah(numberInSurah: 2, text: 'اللَّهُ الصَّمَدُ'),
    _MushafAyah(numberInSurah: 3, text: 'لَمْ يَلِدْ وَلَمْ يُولَدْ'),
    _MushafAyah(numberInSurah: 4, text: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ'),
  ],
  113: [
    _MushafAyah(numberInSurah: 1, text: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ'),
    _MushafAyah(numberInSurah: 2, text: 'مِن شَرِّ مَا خَلَقَ'),
    _MushafAyah(numberInSurah: 3, text: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ'),
    _MushafAyah(numberInSurah: 4, text: 'وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ'),
    _MushafAyah(numberInSurah: 5, text: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ'),
  ],
  114: [
    _MushafAyah(numberInSurah: 1, text: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ'),
    _MushafAyah(numberInSurah: 2, text: 'مَلِكِ النَّاسِ'),
    _MushafAyah(numberInSurah: 3, text: 'إِلَٰهِ النَّاسِ'),
    _MushafAyah(numberInSurah: 4, text: 'مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ'),
    _MushafAyah(numberInSurah: 5, text: 'الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ'),
    _MushafAyah(numberInSurah: 6, text: 'مِنَ الْجِنَّةِ وَالنَّاسِ'),
  ],
};

class ClassroomScreen extends StatefulWidget {
  final int sessionId;
  final String? initialTitle;

  const ClassroomScreen({
    super.key,
    required this.sessionId,
    this.initialTitle,
  });

  @override
  State<ClassroomScreen> createState() => _ClassroomScreenState();
}

class _ClassroomScreenState extends State<ClassroomScreen> {
  static const int _maxStrokes = 2000;

  ClassroomRoomInfo? _room;
  bool _loading = true;
  String? _error;

  bool _joined = false;
  bool _manualLeave = false;
  String _wsStatus = 'idle'; // idle | connecting | connected | reconnecting | disconnected
  String? _mediaNotice;

  bool _audioEnabled = true;
  bool _videoEnabled = true;
  bool _hasAudioTrack = false;
  bool _hasVideoTrack = false;
  bool _isFrontCamera = true;
  bool _speakerOn = true;
  bool _handRaised = false;

  String? _selfPeerId;
  final List<ClassroomPeer> _peers = [];
  final Map<String, RTCPeerConnection> _pcs = {};
  final Map<String, RTCVideoRenderer> _remoteRenderers = {};
  final Map<String, List<RTCIceCandidate>> _pendingCandidates = {};

  final RTCVideoRenderer _localRenderer = RTCVideoRenderer();
  bool _localRendererReady = false;
  MediaStream? _localStream;

  WebSocket? _ws;
  StreamSubscription<dynamic>? _wsSub;
  Timer? _pingTimer;
  Timer? _reconnectTimer;
  int _reconnectSeconds = 2;

  String _stageMode = 'video'; // video | mushaf | whiteboard
  int _mushafSurah = 1;
  Map<String, String> _mushafMarks = {};
  String _activeMarkTool = 'jali'; // jali | khafi | tajweed | erase
  List<_MushafAyah> _ayahs = [];
  bool _loadingAyahs = false;
  final Map<int, List<_MushafAyah>> _ayahCache = {};
  final Dio _quranDio = Dio(
    BaseOptions(
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 12),
    ),
  );

  final List<WhiteboardStroke> _wbStrokes = [];
  Offset? _lastPanNorm;
  String _wbColor = '#E2C06E';

  final ValueNotifier<List<ClassroomChatMessage>> _messagesNotifier =
      ValueNotifier<List<ClassroomChatMessage>>(const []);
  bool _chatOpen = false;
  int _unreadChat = 0;

  bool get _isStaff =>
      _room?.role == 'teacher' || _room?.role == 'admin';

  @override
  void initState() {
    super.initState();
    _init();
  }

  @override
  void dispose() {
    _manualLeave = true;
    _pingTimer?.cancel();
    _reconnectTimer?.cancel();
    unawaited(_wsSub?.cancel());
    try {
      _ws?.close();
    } catch (_) {}
    for (final pc in _pcs.values) {
      unawaited(pc.close());
    }
    _pcs.clear();
    for (final renderer in _remoteRenderers.values) {
      renderer.srcObject = null;
      unawaited(renderer.dispose());
    }
    _remoteRenderers.clear();
    if (_localStream != null) {
      for (final track in _localStream!.getTracks()) {
        try {
          track.stop();
        } catch (_) {}
      }
      unawaited(_localStream!.dispose());
      _localStream = null;
    }
    if (_localRendererReady) {
      _localRenderer.srcObject = null;
      unawaited(_localRenderer.dispose());
    }
    try {
      unawaited(Helper.setSpeakerphoneOn(false));
    } catch (_) {}
    _messagesNotifier.dispose();
    _quranDio.close(force: true);
    super.dispose();
  }

  Future<void> _init() async {
    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final res = await ApiClient.instance.get('/sessions/${widget.sessionId}/room');
      final rawRoom = res['room'];
      if (rawRoom is! Map) {
        throw ApiException('تعذر تحميل بيانات القاعة المباشرة');
      }
      final info = ClassroomRoomInfo.fromJson(Map<String, dynamic>.from(rawRoom));
      if (!mounted) return;
      setState(() {
        _room = info;
        _loading = false;
      });
      await _initLocalMedia();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _initLocalMedia() async {
    try {
      await _localRenderer.initialize();
      _localRendererReady = true;
    } catch (_) {
      _localRendererReady = false;
    }

    try {
      await [Permission.camera, Permission.microphone].request();
    } catch (_) {
      // Safe fallback in environments without permission plugin support
    }

    if (!mounted) return;

    try {
      final stream = await navigator.mediaDevices.getUserMedia({
        'audio': true,
        'video': {
          'facingMode': 'user',
          'width': {'ideal': 640},
          'height': {'ideal': 480},
        },
      });
      if (!mounted) {
        for (final t in stream.getTracks()) {
          t.stop();
        }
        return;
      }
      _localStream = stream;
      if (_localRendererReady) {
        _localRenderer.srcObject = stream;
      }
      setState(() {
        _hasAudioTrack = stream.getAudioTracks().isNotEmpty;
        _hasVideoTrack = stream.getVideoTracks().isNotEmpty;
        _audioEnabled = _hasAudioTrack;
        _videoEnabled = _hasVideoTrack;
        _mediaNotice = null;
      });
      return;
    } catch (_) {
      // Fallback to audio-only
    }

    try {
      final audioOnly = await navigator.mediaDevices.getUserMedia({
        'audio': true,
        'video': false,
      });
      if (!mounted) {
        for (final t in audioOnly.getTracks()) {
          t.stop();
        }
        return;
      }
      _localStream = audioOnly;
      setState(() {
        _hasAudioTrack = audioOnly.getAudioTracks().isNotEmpty;
        _hasVideoTrack = false;
        _audioEnabled = _hasAudioTrack;
        _videoEnabled = false;
        _mediaNotice =
            'تم تفعيل الميكروفون فقط (تعذر تشغيل الكاميرا أو لم يُمنح الإذن).';
      });
      return;
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _hasAudioTrack = false;
        _hasVideoTrack = false;
        _audioEnabled = false;
        _videoEnabled = false;
        _mediaNotice =
            'لم يتم منح إذن الكاميرا أو الميكروفون — ستنضم في وضع الاستماع والدردشة.';
      });
    }
  }

  Future<void> _joinRoom() async {
    if (_room == null) return;
    _manualLeave = false;
    setState(() => _joined = true);
    try {
      await Helper.setSpeakerphoneOn(_speakerOn);
    } catch (_) {}
    await _loadSurahAyahs(_mushafSurah);
    await _connectWebSocket();
  }

  Future<void> _connectWebSocket() async {
    final room = _room;
    if (room == null || _manualLeave || !mounted) return;

    _reconnectTimer?.cancel();
    _pingTimer?.cancel();
    await _wsSub?.cancel();
    _wsSub = null;
    try {
      await _ws?.close();
    } catch (_) {}
    _ws = null;

    setState(() {
      _wsStatus = _reconnectSeconds > 2 ? 'reconnecting' : 'connecting';
    });

    try {
      final wsUri = ApiClient.instance.buildWebSocketUri(room.wsPath);
      final cookie = await ApiClient.instance
          .getCookieHeader(Uri.parse(AppConfig.apiBaseUrl));
      final headers = <String, dynamic>{
        if (cookie.isNotEmpty) 'Cookie': cookie,
      };
      final ws = await WebSocket.connect(wsUri.toString(), headers: headers);
      if (_manualLeave || !mounted) {
        await ws.close();
        return;
      }

      _ws = ws;
      _reconnectSeconds = 2;
      setState(() => _wsStatus = 'connected');

      _sendWs({
        'type': 'media-state',
        'audioEnabled': _audioEnabled,
        'videoEnabled': _videoEnabled,
        'screenSharing': false,
        'handRaised': _handRaised,
      });

      _pingTimer = Timer.periodic(const Duration(seconds: 20), (_) {
        _sendWs({'type': 'ping'});
      });

      _wsSub = ws.listen(
        _onWsMessage,
        onDone: () {
          _pingTimer?.cancel();
          if (!_manualLeave && mounted) {
            setState(() => _wsStatus = 'disconnected');
            _scheduleReconnect();
          }
        },
        onError: (_) {
          _pingTimer?.cancel();
          if (!_manualLeave && mounted) {
            setState(() => _wsStatus = 'disconnected');
            _scheduleReconnect();
          }
        },
        cancelOnError: true,
      );
    } catch (e) {
      if (!_manualLeave && mounted) {
        setState(() => _wsStatus = 'disconnected');
        _scheduleReconnect();
      }
    }
  }

  void _scheduleReconnect() {
    if (_manualLeave || !mounted) return;
    _reconnectTimer?.cancel();
    final delay = _reconnectSeconds;
    _reconnectSeconds = (_reconnectSeconds * 2).clamp(2, 15);
    _reconnectTimer = Timer(Duration(seconds: delay), () {
      if (!_manualLeave && mounted) {
        unawaited(_connectWebSocket());
      }
    });
  }

  void _sendWs(Map<String, dynamic> payload) {
    final ws = _ws;
    if (ws == null || ws.readyState != WebSocket.open) return;
    try {
      ws.add(jsonEncode(payload));
    } catch (_) {}
  }

  void _onWsMessage(dynamic raw) {
    if (!mounted) return;
    Map<String, dynamic> msg;
    try {
      final decoded = jsonDecode(raw.toString());
      if (decoded is! Map) return;
      msg = Map<String, dynamic>.from(decoded);
    } catch (_) {
      return;
    }

    final type = msg['type']?.toString();
    switch (type) {
      case 'room-state':
        final selfMap = msg['self'];
        final peersRaw = (msg['peers'] as List?) ?? const [];
        final self = selfMap is Map
            ? ClassroomPeer.fromJson(Map<String, dynamic>.from(selfMap))
            : null;
        final existingPeers = peersRaw
            .whereType<Map>()
            .map((p) => ClassroomPeer.fromJson(Map<String, dynamic>.from(p)))
            .toList();

        setState(() {
          _selfPeerId = self?.peerId;
          _peers
            ..clear()
            ..addAll(existingPeers);

          final rs = msg['roomState'];
          if (rs is Map) {
            final sm = rs['stageMode']?.toString();
            if (sm == 'video' || sm == 'mushaf' || sm == 'whiteboard') {
              _stageMode = sm!;
            }
            final mushaf = rs['mushaf'];
            if (mushaf is Map) {
              final sNum = int.tryParse('${mushaf['surahNumber'] ?? ''}');
              if (sNum != null && sNum >= 1 && sNum <= 114) {
                _mushafSurah = sNum;
              }
              final marks = mushaf['marks'];
              if (marks is Map) {
                _mushafMarks = marks.map(
                  (k, v) => MapEntry(k.toString(), v.toString()),
                );
              }
            }
          }
        });
        unawaited(_loadSurahAyahs(_mushafSurah));

        for (final peer in existingPeers) {
          if (_selfPeerId != null && _selfPeerId!.compareTo(peer.peerId) > 0) {
            unawaited(_createAndSendOffer(peer.peerId));
          } else {
            unawaited(_getOrCreatePeerConnection(peer.peerId));
          }
        }
        break;

      case 'peer-joined':
        final rawPeer = msg['peer'];
        if (rawPeer is! Map) return;
        final peer = ClassroomPeer.fromJson(Map<String, dynamic>.from(rawPeer));
        setState(() {
          final idx = _peers.indexWhere((p) => p.peerId == peer.peerId);
          if (idx >= 0) {
            _peers[idx] = peer;
          } else {
            _peers.add(peer);
          }
        });
        if (_selfPeerId != null && _selfPeerId!.compareTo(peer.peerId) > 0) {
          unawaited(_createAndSendOffer(peer.peerId));
        } else {
          unawaited(_getOrCreatePeerConnection(peer.peerId));
        }
        break;

      case 'peer-left':
        final peerId = msg['peerId']?.toString() ?? '';
        if (peerId.isEmpty) return;
        unawaited(_closePeer(peerId));
        setState(() {
          _peers.removeWhere((p) => p.peerId == peerId);
        });
        break;

      case 'peer-media-state':
        final peerId = msg['peerId']?.toString() ?? '';
        setState(() {
          final idx = _peers.indexWhere((p) => p.peerId == peerId);
          if (idx >= 0) {
            _peers[idx] = _peers[idx].copyWith(
              audioEnabled: msg['audioEnabled'] == true,
              videoEnabled: msg['videoEnabled'] == true,
              screenSharing: msg['screenSharing'] == true,
              handRaised: msg['handRaised'] == true,
            );
          }
        });
        break;

      case 'offer':
        final fromPeerId = msg['fromPeerId']?.toString() ?? '';
        final sdpMap = msg['sdp'];
        if (fromPeerId.isEmpty || sdpMap is! Map) return;
        final sdpStr = sdpMap['sdp']?.toString();
        if (sdpStr == null || sdpStr.isEmpty) return;
        unawaited(_handleOffer(fromPeerId, sdpStr));
        break;

      case 'answer':
        final fromPeerId = msg['fromPeerId']?.toString() ?? '';
        final sdpMap = msg['sdp'];
        if (fromPeerId.isEmpty || sdpMap is! Map) return;
        final sdpStr = sdpMap['sdp']?.toString();
        if (sdpStr == null || sdpStr.isEmpty) return;
        unawaited(_handleAnswer(fromPeerId, sdpStr));
        break;

      case 'ice-candidate':
        final fromPeerId = msg['fromPeerId']?.toString() ?? '';
        final cMap = msg['candidate'];
        if (fromPeerId.isEmpty || cMap is! Map) return;
        final cand = RTCIceCandidate(
          (cMap['candidate'] ?? '').toString(),
          cMap['sdpMid']?.toString(),
          cMap['sdpMLineIndex'] is int
              ? cMap['sdpMLineIndex'] as int
              : int.tryParse('${cMap['sdpMLineIndex'] ?? ''}'),
        );
        unawaited(_handleRemoteCandidate(fromPeerId, cand));
        break;

      case 'chat':
        final chatMsg = ClassroomChatMessage.fromJson(msg);
        final next = List<ClassroomChatMessage>.from(_messagesNotifier.value)
          ..add(chatMsg);
        _messagesNotifier.value = next;
        if (!_chatOpen && chatMsg.fromPeerId != _selfPeerId) {
          setState(() => _unreadChat++);
        }
        break;

      case 'stage-mode':
        final mode = msg['mode']?.toString();
        if (mode == 'video' || mode == 'mushaf' || mode == 'whiteboard') {
          setState(() => _stageMode = mode!);
        }
        break;

      case 'mushaf-sync':
        final sNum = int.tryParse('${msg['surahNumber'] ?? ''}');
        final marks = msg['marks'];
        setState(() {
          if (sNum != null && sNum >= 1 && sNum <= 114) {
            _mushafSurah = sNum;
          }
          if (marks is Map) {
            _mushafMarks = marks.map(
              (k, v) => MapEntry(k.toString(), v.toString()),
            );
          }
        });
        if (sNum != null) {
          unawaited(_loadSurahAyahs(sNum));
        }
        break;

      case 'whiteboard-stroke':
        final stroke = WhiteboardStroke.fromJson(msg);
        setState(() {
          if (_wbStrokes.length >= _maxStrokes) {
            _wbStrokes.removeAt(0);
          }
          _wbStrokes.add(stroke);
        });
        break;

      case 'whiteboard-clear':
        setState(() => _wbStrokes.clear());
        break;

      case 'error':
        final text = msg['message']?.toString() ?? 'حدث خطأ في القاعة';
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(text)),
        );
        break;
    }
  }

  Future<RTCPeerConnection> _getOrCreatePeerConnection(
      String remotePeerId) async {
    final existing = _pcs[remotePeerId];
    if (existing != null) return existing;

    final config = <String, dynamic>{
      'iceServers': _room?.iceServers ?? ClassroomRoomInfo.defaultIceServers,
      'sdpSemantics': 'unified-plan',
    };
    final pc = await createPeerConnection(config);
    _pcs[remotePeerId] = pc;

    final stream = _localStream;
    if (stream != null) {
      for (final track in stream.getTracks()) {
        await pc.addTrack(track, stream);
      }
    } else {
      await pc.addTransceiver(
        kind: RTCRtpMediaType.RTCRtpMediaTypeAudio,
        init: RTCRtpTransceiverInit(direction: TransceiverDirection.RecvOnly),
      );
      await pc.addTransceiver(
        kind: RTCRtpMediaType.RTCRtpMediaTypeVideo,
        init: RTCRtpTransceiverInit(direction: TransceiverDirection.RecvOnly),
      );
    }

    pc.onIceCandidate = (RTCIceCandidate candidate) {
      if (candidate.candidate == null || candidate.candidate!.isEmpty) return;
      _sendWs({
        'type': 'ice-candidate',
        'targetPeerId': remotePeerId,
        'candidate': {
          'candidate': candidate.candidate,
          'sdpMid': candidate.sdpMid,
          'sdpMLineIndex': candidate.sdpMLineIndex,
        },
      });
    };

    pc.onTrack = (RTCTrackEvent event) async {
      var renderer = _remoteRenderers[remotePeerId];
      if (renderer == null) {
        renderer = RTCVideoRenderer();
        await renderer.initialize();
        if (!mounted) {
          await renderer.dispose();
          return;
        }
        _remoteRenderers[remotePeerId] = renderer;
      }
      if (event.streams.isNotEmpty) {
        renderer.srcObject = event.streams.first;
      } else {
        final fallback = renderer.srcObject ?? await createLocalMediaStream('remote_$remotePeerId');
        await fallback.addTrack(event.track);
        renderer.srcObject = fallback;
      }
      if (mounted) setState(() {});
    };

    pc.onConnectionState = (RTCPeerConnectionState state) {
      if (state == RTCPeerConnectionState.RTCPeerConnectionStateFailed &&
          _selfPeerId != null &&
          _selfPeerId!.compareTo(remotePeerId) > 0) {
        unawaited(_createAndSendOffer(remotePeerId, iceRestart: true));
      }
    };

    return pc;
  }

  Future<void> _createAndSendOffer(
    String remotePeerId, {
    bool iceRestart = false,
  }) async {
    try {
      final pc = await _getOrCreatePeerConnection(remotePeerId);
      final offer = await pc.createOffer(
        iceRestart ? {'iceRestart': true} : <String, dynamic>{},
      );
      await pc.setLocalDescription(offer);
      if (offer.sdp != null) {
        _sendWs({
          'type': 'offer',
          'targetPeerId': remotePeerId,
          'sdp': {'type': 'offer', 'sdp': offer.sdp},
        });
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تعذر إنشاء اتصال الفيديو مع الطرف الآخر')),
        );
      }
    }
  }

  Future<void> _handleOffer(String fromPeerId, String sdp) async {
    try {
      final pc = await _getOrCreatePeerConnection(fromPeerId);
      await pc.setRemoteDescription(RTCSessionDescription(sdp, 'offer'));
      await _flushCandidates(fromPeerId, pc);
      final answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (answer.sdp != null) {
        _sendWs({
          'type': 'answer',
          'targetPeerId': fromPeerId,
          'sdp': {'type': 'answer', 'sdp': answer.sdp},
        });
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تعذر قبول اتصال الفيديو الوارد')),
        );
      }
    }
  }

  Future<void> _handleAnswer(String fromPeerId, String sdp) async {
    final pc = _pcs[fromPeerId];
    if (pc == null) return;
    try {
      await pc.setRemoteDescription(RTCSessionDescription(sdp, 'answer'));
      await _flushCandidates(fromPeerId, pc);
    } catch (_) {}
  }

  Future<void> _handleRemoteCandidate(
    String fromPeerId,
    RTCIceCandidate candidate,
  ) async {
    final pc = _pcs[fromPeerId];
    final hasRemote = pc != null && (await pc.getRemoteDescription()) != null;
    if (pc != null && hasRemote) {
      try {
        await pc.addCandidate(candidate);
      } catch (_) {}
    } else {
      (_pendingCandidates[fromPeerId] ??= []).add(candidate);
    }
  }

  Future<void> _flushCandidates(String peerId, RTCPeerConnection pc) async {
    final queued = _pendingCandidates.remove(peerId);
    if (queued == null || queued.isEmpty) return;
    for (final c in queued) {
      try {
        await pc.addCandidate(c);
      } catch (_) {}
    }
  }

  Future<void> _closePeer(String peerId) async {
    final pc = _pcs.remove(peerId);
    if (pc != null) {
      pc.onIceCandidate = null;
      pc.onTrack = null;
      pc.onConnectionState = null;
      await pc.close();
    }
    _pendingCandidates.remove(peerId);
    final renderer = _remoteRenderers.remove(peerId);
    if (renderer != null) {
      renderer.srcObject = null;
      await renderer.dispose();
    }
  }

  void _toggleAudio() {
    final tracks = _localStream?.getAudioTracks() ?? const [];
    if (tracks.isEmpty) return;
    final next = !_audioEnabled;
    for (final t in tracks) {
      t.enabled = next;
    }
    setState(() => _audioEnabled = next);
    if (_joined) {
      _sendWs({
        'type': 'media-state',
        'audioEnabled': next,
        'videoEnabled': _videoEnabled,
        'screenSharing': false,
        'handRaised': _handRaised,
      });
    }
  }

  void _toggleVideo() {
    final tracks = _localStream?.getVideoTracks() ?? const [];
    if (tracks.isEmpty) return;
    final next = !_videoEnabled;
    for (final t in tracks) {
      t.enabled = next;
    }
    setState(() => _videoEnabled = next);
    if (_joined) {
      _sendWs({
        'type': 'media-state',
        'audioEnabled': _audioEnabled,
        'videoEnabled': next,
        'screenSharing': false,
        'handRaised': _handRaised,
      });
    }
  }

  Future<void> _switchCamera() async {
    final tracks = _localStream?.getVideoTracks() ?? const [];
    if (tracks.isEmpty) return;
    try {
      await Helper.switchCamera(tracks.first);
      setState(() => _isFrontCamera = !_isFrontCamera);
    } catch (_) {}
  }

  Future<void> _toggleSpeaker() async {
    final next = !_speakerOn;
    try {
      await Helper.setSpeakerphoneOn(next);
    } catch (_) {}
    setState(() => _speakerOn = next);
  }

  void _toggleHand() {
    final next = !_handRaised;
    setState(() => _handRaised = next);
    _sendWs({
      'type': 'media-state',
      'audioEnabled': _audioEnabled,
      'videoEnabled': _videoEnabled,
      'screenSharing': false,
      'handRaised': next,
    });
  }

  void _selectStage(String mode) {
    setState(() => _stageMode = mode);
    if (_isStaff) {
      _sendWs({'type': 'stage-mode', 'mode': mode});
    }
    if (mode == 'mushaf' && _ayahs.isEmpty) {
      unawaited(_loadSurahAyahs(_mushafSurah));
    }
  }

  Future<void> _loadSurahAyahs(int surahNumber) async {
    if (_ayahCache.containsKey(surahNumber)) {
      if (mounted) {
        setState(() => _ayahs = _ayahCache[surahNumber]!);
      }
      return;
    }

    if (mounted) setState(() => _loadingAyahs = true);
    try {
      final res = await _quranDio.get<dynamic>(
        'https://api.alquran.cloud/v1/surah/$surahNumber/quran-uthmani',
      );
      final data = res.data;
      if (data is Map && data['data'] is Map && data['data']['ayahs'] is List) {
        final rawAyahs = data['data']['ayahs'] as List;
        final parsed = rawAyahs
            .whereType<Map>()
            .map(
              (a) => _MushafAyah(
                numberInSurah:
                    int.tryParse('${a['numberInSurah'] ?? 1}') ?? 1,
                text: (a['text'] ?? '').toString(),
              ),
            )
            .toList();
        _ayahCache[surahNumber] = parsed;
        if (mounted && _mushafSurah == surahNumber) {
          setState(() => _ayahs = parsed);
        }
        return;
      }
    } catch (_) {
      // Fallback below
    } finally {
      if (mounted) setState(() => _loadingAyahs = false);
    }

    final fallback = _fallbackSurahs[surahNumber] ?? const [];
    if (mounted && _mushafSurah == surahNumber) {
      setState(() => _ayahs = fallback);
    }
  }

  void _syncMushaf(int surahNumber, Map<String, String> marks) {
    setState(() {
      _mushafSurah = surahNumber;
      _mushafMarks = Map<String, String>.from(marks);
    });
    _sendWs({
      'type': 'mushaf-sync',
      'surahNumber': surahNumber,
      'marks': _mushafMarks,
    });
    unawaited(_loadSurahAyahs(surahNumber));
  }

  void _handleWordTap(int ayahNumber, int wordIndex) {
    if (!_isStaff) return;
    final key = '$ayahNumber:$wordIndex';
    final nextMarks = Map<String, String>.from(_mushafMarks);
    if (_activeMarkTool == 'erase' || nextMarks[key] == _activeMarkTool) {
      nextMarks.remove(key);
    } else {
      nextMarks[key] = _activeMarkTool;
    }
    _syncMushaf(_mushafSurah, nextMarks);
  }

  Future<void> _updateSessionStatus(String status) async {
    try {
      await ApiClient.instance
          .patch('/sessions/${widget.sessionId}', data: {'status': status});
      final res = await ApiClient.instance.get('/sessions/${widget.sessionId}/room');
      if (mounted && res['room'] is Map) {
        setState(() {
          _room = ClassroomRoomInfo.fromJson(
            Map<String, dynamic>.from(res['room'] as Map),
          );
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              status == 'live'
                  ? 'تم بدء الحلقة — القاعة مباشرة الآن'
                  : 'تم إنهاء الحلقة وتسجيلها كمكتملة',
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  Future<void> _markAttendance() async {
    try {
      await ApiClient.instance.post(
        '/sessions/${widget.sessionId}/attendance',
        data: {'attended': true},
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تم تسجيل حضور الطالب بنجاح')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  Future<void> _openNotesDialog() async {
    final notesCtrl = TextEditingController(text: _room?.teacherNotes ?? '');
    final hwCtrl = TextEditingController(text: _room?.homeworkAssigned ?? '');
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AkfeenColors.surfaceDark,
        title: const Text('ملاحظات المعلم والواجب'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: notesCtrl,
              maxLines: 3,
              decoration: const InputDecoration(labelText: 'ملاحظات الجلسة'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: hwCtrl,
              maxLines: 2,
              decoration: const InputDecoration(labelText: 'الواجب المكلف به'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('إلغاء'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(minimumSize: const Size(88, 40)),
            onPressed: () async {
              try {
                await ApiClient.instance.patch(
                  '/sessions/${widget.sessionId}',
                  data: {
                    'teacherNotes': notesCtrl.text.trim(),
                    'homeworkAssigned': hwCtrl.text.trim(),
                  },
                );
                if (mounted && _room != null) {
                  setState(() {
                    _room = ClassroomRoomInfo(
                      sessionId: _room!.sessionId,
                      meetingRoom: _room!.meetingRoom,
                      provider: _room!.provider,
                      wsPath: _room!.wsPath,
                      iceServers: _room!.iceServers,
                      displayName: _room!.displayName,
                      role: _room!.role,
                      status: _room!.status,
                      surah: _room!.surah,
                      scheduledAt: _room!.scheduledAt,
                      durationMinutes: _room!.durationMinutes,
                      studentName: _room!.studentName,
                      teacherName: _room!.teacherName,
                      teacherNotes: notesCtrl.text.trim(),
                      homeworkAssigned: hwCtrl.text.trim(),
                    );
                  });
                }
                if (ctx.mounted) Navigator.pop(ctx);
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('تم حفظ الملاحظات بنجاح')),
                  );
                }
              } catch (e) {
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(e.toString())),
                  );
                }
              }
            },
            child: const Text('حفظ'),
          ),
        ],
      ),
    );
    notesCtrl.dispose();
    hwCtrl.dispose();
  }

  Future<void> _openChatSheet() async {
    setState(() {
      _chatOpen = true;
      _unreadChat = 0;
    });
    final ctrl = TextEditingController();
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AkfeenColors.surfaceDark,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(
          left: 16,
          right: 16,
          top: 16,
          bottom: MediaQuery.of(ctx).viewInsets.bottom + 16,
        ),
        child: SizedBox(
          height: MediaQuery.of(ctx).size.height * 0.55,
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'دردشة القاعة المباشرة',
                    style: TextStyle(
                      color: AkfeenColors.ivory,
                      fontWeight: FontWeight.w800,
                      fontSize: 16,
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded),
                    onPressed: () => Navigator.pop(ctx),
                  ),
                ],
              ),
              const Divider(height: 1),
              Expanded(
                child: ValueListenableBuilder<List<ClassroomChatMessage>>(
                  valueListenable: _messagesNotifier,
                  builder: (_, messages, __) {
                    if (messages.isEmpty) {
                      return const Center(
                        child: Text(
                          'لا توجد رسائل بعد — ابدأ المحادثة',
                          style: TextStyle(color: AkfeenColors.muted),
                        ),
                      );
                    }
                    return ListView.builder(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      itemCount: messages.length,
                      itemBuilder: (_, i) {
                        final m = messages[i];
                        final isMe = m.fromPeerId == _selfPeerId;
                        return Align(
                          alignment: isMe
                              ? Alignment.centerRight
                              : Alignment.centerLeft,
                          child: Container(
                            margin: const EdgeInsets.symmetric(vertical: 4),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 8,
                            ),
                            constraints: const BoxConstraints(maxWidth: 280),
                            decoration: BoxDecoration(
                              color: isMe
                                  ? AkfeenColors.gold.withOpacity(0.2)
                                  : AkfeenColors.bg,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: isMe
                                    ? AkfeenColors.gold.withOpacity(0.45)
                                    : AkfeenColors.gold.withOpacity(0.15),
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${m.name} (${roleLabelAr(m.role)})',
                                  style: const TextStyle(
                                    color: AkfeenColors.goldLight,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  m.text,
                                  style: const TextStyle(
                                    color: AkfeenColors.ivory,
                                    fontSize: 13,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: ctrl,
                      decoration: const InputDecoration(
                        hintText: 'اكتب رسالة داخل الحلقة...',
                        isDense: true,
                      ),
                      onSubmitted: (val) {
                        final trimmed = val.trim();
                        if (trimmed.isEmpty) return;
                        _sendWs({'type': 'chat', 'text': trimmed});
                        ctrl.clear();
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    style: IconButton.styleFrom(
                      backgroundColor: AkfeenColors.gold,
                      foregroundColor: AkfeenColors.bg,
                    ),
                    icon: const Icon(Icons.send_rounded),
                    onPressed: () {
                      final trimmed = ctrl.text.trim();
                      if (trimmed.isEmpty) return;
                      _sendWs({'type': 'chat', 'text': trimmed});
                      ctrl.clear();
                    },
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
    ctrl.dispose();
    if (mounted) {
      setState(() => _chatOpen = false);
    }
  }

  void _leaveRoom() {
    _manualLeave = true;
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final title = _room?.surah ?? widget.initialTitle ?? 'قاعة الحلقة المباشرة';

    if (_loading) {
      return Scaffold(
        appBar: AppBar(title: Text(title)),
        body: const Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(color: AkfeenColors.gold),
              SizedBox(height: 12),
              Text(
                'جارٍ تجهيز القاعة المباشرة...',
                style: TextStyle(color: AkfeenColors.muted),
              ),
            ],
          ),
        ),
      );
    }

    if (_error != null || _room == null) {
      return Scaffold(
        appBar: AppBar(title: Text(title)),
        body: ErrorRetryView(
          message: _error ?? 'تعذر تحميل بيانات القاعة',
          onRetry: _init,
        ),
      );
    }

    return _joined ? _buildInCallView(_room!) : _buildPreJoinView(_room!);
  }

  Widget _buildPreJoinView(ClassroomRoomInfo room) {
    return Scaffold(
      appBar: AppBar(
        title: Text(room.surah ?? widget.initialTitle ?? 'قاعة الحلقة المباشرة'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AspectRatio(
            aspectRatio: 4 / 3,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(20),
              child: Container(
                decoration: BoxDecoration(
                  color: AkfeenColors.surfaceDark,
                  border: Border.all(
                    color: AkfeenColors.gold.withOpacity(0.35),
                    width: 1.5,
                  ),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (_localRendererReady && _hasVideoTrack && _videoEnabled)
                      RTCVideoView(
                        _localRenderer,
                        mirror: _isFrontCamera,
                        objectFit:
                            RTCVideoViewObjectFit.RTCVideoViewObjectFitCover,
                      )
                    else
                      Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            CircleAvatar(
                              radius: 36,
                              backgroundColor:
                                  AkfeenColors.gold.withOpacity(0.2),
                              child: Text(
                                room.displayName.isNotEmpty
                                    ? room.displayName[0]
                                    : 'م',
                                style: const TextStyle(
                                  color: AkfeenColors.goldLight,
                                  fontSize: 28,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                            ),
                            const SizedBox(height: 10),
                            Text(
                              _hasVideoTrack
                                  ? 'الكاميرا مغلقة'
                                  : 'لا توجد كاميرا متاحة',
                              style: const TextStyle(
                                color: AkfeenColors.muted,
                                fontSize: 13,
                              ),
                            ),
                          ],
                        ),
                      ),
                    Positioned(
                      bottom: 12,
                      left: 12,
                      right: 12,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          _roundControl(
                            icon: _audioEnabled
                                ? Icons.mic_rounded
                                : Icons.mic_off_rounded,
                            active: _audioEnabled,
                            onTap: _hasAudioTrack ? _toggleAudio : null,
                          ),
                          const SizedBox(width: 12),
                          _roundControl(
                            icon: _videoEnabled
                                ? Icons.videocam_rounded
                                : Icons.videocam_off_rounded,
                            active: _videoEnabled,
                            onTap: _hasVideoTrack ? _toggleVideo : null,
                          ),
                          if (_hasVideoTrack) ...[
                            const SizedBox(width: 12),
                            _roundControl(
                              icon: Icons.cameraswitch_rounded,
                              active: true,
                              onTap: _switchCamera,
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          if (_mediaNotice != null) ...[
            const SizedBox(height: 12),
            AkfeenCard(
              borderColor: AkfeenColors.gold.withOpacity(0.4),
              child: Row(
                children: [
                  const Icon(Icons.info_outline_rounded,
                      color: AkfeenColors.goldLight, size: 20),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      _mediaNotice!,
                      style: const TextStyle(
                        color: AkfeenColors.ivory,
                        fontSize: 12,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 14),
          AkfeenCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        room.surah ?? 'حلقة قرآن كريم',
                        style: const TextStyle(
                          color: AkfeenColors.ivory,
                          fontSize: 17,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ),
                    StatusBadge(
                      label: sessionStatusLabel(room.status),
                      color: sessionStatusColor(room.status),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'المعلم: ${room.teacherName ?? '—'}',
                  style: const TextStyle(color: AkfeenColors.muted, fontSize: 13),
                ),
                Text(
                  'الطالب: ${room.studentName ?? '—'}',
                  style: const TextStyle(color: AkfeenColors.muted, fontSize: 13),
                ),
                Text(
                  'المدة: ${room.durationMinutes} دقيقة · اتصال مباشر داخل التطبيق (WebRTC)',
                  style: const TextStyle(
                    color: AkfeenColors.goldLight,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          ElevatedButton.icon(
            onPressed: _joinRoom,
            icon: const Icon(Icons.video_call_rounded),
            label: const Text('انضمام إلى القاعة الآن'),
          ),
        ],
      ),
    );
  }

  Widget _buildInCallView(ClassroomRoomInfo room) {
    final connected = _wsStatus == 'connected';
    return Scaffold(
      backgroundColor: const Color(0xFF070F0A),
      appBar: AppBar(
        backgroundColor: AkfeenColors.surfaceDark,
        titleSpacing: 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              room.surah ?? widget.initialTitle ?? 'حلقة قرآن كريم',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
              overflow: TextOverflow.ellipsis,
            ),
            Row(
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: connected
                        ? AkfeenColors.emerald
                        : AkfeenColors.goldLight,
                  ),
                ),
                const SizedBox(width: 5),
                Text(
                  connected ? 'متصل' : 'جارٍ الاتصال...',
                  style: TextStyle(
                    fontSize: 11,
                    color: connected
                        ? AkfeenColors.emerald
                        : AkfeenColors.goldLight,
                  ),
                ),
                const SizedBox(width: 10),
                const Icon(Icons.people_alt_outlined,
                    size: 13, color: AkfeenColors.muted),
                const SizedBox(width: 3),
                Text(
                  '${_peers.length + 1}',
                  style: const TextStyle(
                    fontSize: 11,
                    color: AkfeenColors.muted,
                  ),
                ),
              ],
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: _speakerOn ? 'مكبر الصوت مفعّل' : 'سماعة الأذن',
            icon: Icon(
              _speakerOn
                  ? Icons.volume_up_rounded
                  : Icons.phone_in_talk_rounded,
              color: _speakerOn ? AkfeenColors.goldLight : AkfeenColors.muted,
            ),
            onPressed: _toggleSpeaker,
          ),
          if (_isStaff)
            PopupMenuButton<String>(
              color: AkfeenColors.surfaceDark,
              onSelected: (val) {
                if (val == 'live') {
                  unawaited(_updateSessionStatus('live'));
                } else if (val == 'completed') {
                  unawaited(_updateSessionStatus('completed'));
                } else if (val == 'attendance') {
                  unawaited(_markAttendance());
                } else if (val == 'notes') {
                  unawaited(_openNotesDialog());
                }
              },
              itemBuilder: (_) => const [
                PopupMenuItem(
                  value: 'live',
                  child: Text('بدء الحلقة (مباشرة)'),
                ),
                PopupMenuItem(
                  value: 'attendance',
                  child: Text('تسجيل حضور الطالب'),
                ),
                PopupMenuItem(
                  value: 'notes',
                  child: Text('ملاحظات المعلم والواجب'),
                ),
                PopupMenuItem(
                  value: 'completed',
                  child: Text('إنهاء الحلقة كمكتملة'),
                ),
              ],
            ),
        ],
      ),
      body: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            color: const Color(0xFF0D2317),
            child: Row(
              children: [
                _stageTab('video', 'الفيديو', Icons.videocam_rounded),
                const SizedBox(width: 8),
                _stageTab('mushaf', 'المصحف', Icons.menu_book_rounded),
                const SizedBox(width: 8),
                _stageTab('whiteboard', 'السبورة', Icons.draw_rounded),
              ],
            ),
          ),
          Expanded(
            child: _stageMode == 'mushaf'
                ? _buildMushafStage()
                : _stageMode == 'whiteboard'
                    ? _buildWhiteboardStage()
                    : _buildVideoStage(),
          ),
          _buildBottomDock(),
        ],
      ),
    );
  }

  Widget _stageTab(String mode, String label, IconData icon) {
    final active = _stageMode == mode;
    return Expanded(
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: () => _selectStage(mode),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 8),
          decoration: BoxDecoration(
            color: active ? AkfeenColors.gold : AkfeenColors.bg,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(
              color: active
                  ? AkfeenColors.gold
                  : AkfeenColors.gold.withOpacity(0.2),
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 16,
                color: active ? AkfeenColors.bg : AkfeenColors.ivory,
              ),
              const SizedBox(width: 5),
              Text(
                label,
                style: TextStyle(
                  color: active ? AkfeenColors.bg : AkfeenColors.ivory,
                  fontWeight: FontWeight.w800,
                  fontSize: 12,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildVideoStage() {
    return Stack(
      children: [
        Padding(
          padding: const EdgeInsets.all(12),
          child: _peers.isEmpty
              ? Center(
                  child: AkfeenCard(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.groups_2_outlined,
                          size: 48,
                          color: AkfeenColors.gold.withOpacity(0.8),
                        ),
                        const SizedBox(height: 10),
                        const Text(
                          'في انتظار انضمام الطرف الآخر...',
                          style: TextStyle(
                            color: AkfeenColors.ivory,
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'أنت متصل الآن بقاعة الحلقة المباشرة داخل التطبيق.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: AkfeenColors.muted,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                )
              : GridView.builder(
                  itemCount: _peers.length,
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: _peers.length == 1 ? 1 : 2,
                    crossAxisSpacing: 10,
                    mainAxisSpacing: 10,
                    childAspectRatio: _peers.length == 1 ? 0.85 : 0.78,
                  ),
                  itemBuilder: (_, i) => _buildRemotePeerTile(_peers[i]),
                ),
        ),
        Positioned(
          bottom: 16,
          left: 16,
          width: 110,
          height: 150,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: Container(
              decoration: BoxDecoration(
                color: AkfeenColors.surfaceDark,
                border: Border.all(
                  color: AkfeenColors.gold.withOpacity(0.6),
                  width: 1.5,
                ),
                borderRadius: BorderRadius.circular(14),
              ),
              child: (_localRendererReady && _hasVideoTrack && _videoEnabled)
                  ? RTCVideoView(
                      _localRenderer,
                      mirror: _isFrontCamera,
                      objectFit:
                          RTCVideoViewObjectFit.RTCVideoViewObjectFitCover,
                    )
                  : const Center(
                      child: Icon(
                        Icons.videocam_off_rounded,
                        color: AkfeenColors.muted,
                      ),
                    ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildRemotePeerTile(ClassroomPeer peer) {
    final renderer = _remoteRenderers[peer.peerId];
    final showVideo = renderer != null &&
        renderer.srcObject != null &&
        (peer.videoEnabled || peer.screenSharing);

    return ClipRRect(
      borderRadius: BorderRadius.circular(18),
      child: Container(
        decoration: BoxDecoration(
          color: const Color(0xFF0D2317),
          border: Border.all(color: AkfeenColors.gold.withOpacity(0.3)),
          borderRadius: BorderRadius.circular(18),
        ),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (showVideo)
              RTCVideoView(
                renderer,
                objectFit: peer.screenSharing
                    ? RTCVideoViewObjectFit.RTCVideoViewObjectFitContain
                    : RTCVideoViewObjectFit.RTCVideoViewObjectFitCover,
              )
            else
              Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CircleAvatar(
                      radius: 34,
                      backgroundColor: AkfeenColors.gold.withOpacity(0.25),
                      child: Text(
                        peer.name.isNotEmpty ? peer.name[0] : 'م',
                        style: const TextStyle(
                          color: AkfeenColors.goldLight,
                          fontSize: 26,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      peer.name,
                      style: const TextStyle(
                        color: AkfeenColors.ivory,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    Text(
                      peer.videoEnabled
                          ? 'جارٍ توصيل الفيديو...'
                          : 'الكاميرا مغلقة',
                      style: const TextStyle(
                        color: AkfeenColors.muted,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
            if (peer.handRaised)
              Positioned(
                top: 10,
                right: 10,
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: AkfeenColors.gold,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.front_hand_rounded,
                          size: 14, color: AkfeenColors.bg),
                      SizedBox(width: 4),
                      Text(
                        'يرفع يده',
                        style: TextStyle(
                          color: AkfeenColors.bg,
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            Positioned(
              bottom: 10,
              left: 10,
              right: 10,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 5,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.black54,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        '${peer.name} · ${roleLabelAr(peer.role)}',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AkfeenColors.ivory,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.all(6),
                    decoration: BoxDecoration(
                      color: peer.audioEnabled
                          ? AkfeenColors.emerald.withOpacity(0.25)
                          : AkfeenColors.danger.withOpacity(0.35),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Icon(
                      peer.audioEnabled
                          ? Icons.mic_rounded
                          : Icons.mic_off_rounded,
                      size: 14,
                      color: peer.audioEnabled
                          ? AkfeenColors.emerald
                          : AkfeenColors.danger,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMushafStage() {
    final surahMeta = kQuranSurahs.firstWhere(
      (s) => s.number == _mushafSurah,
      orElse: () => kQuranSurahs.first,
    );

    return Column(
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          color: const Color(0xFF102A1B),
          child: Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<int>(
                      value: _mushafSurah,
                      dropdownColor: AkfeenColors.surfaceDark,
                      decoration: const InputDecoration(
                        isDense: true,
                        contentPadding: EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 8,
                        ),
                      ),
                      items: kQuranSurahs
                          .map(
                            (s) => DropdownMenuItem<int>(
                              value: s.number,
                              child: Text(
                                '${s.number}. سورة ${s.name} (${s.ayahs})',
                                style: const TextStyle(fontSize: 13),
                              ),
                            ),
                          )
                          .toList(),
                      onChanged: _isStaff
                          ? (val) {
                              if (val != null) _syncMushaf(val, {});
                            }
                          : null,
                    ),
                  ),
                  if (_isStaff) ...[
                    const SizedBox(width: 8),
                    IconButton(
                      tooltip: 'مسح جميع العلامات',
                      icon: const Icon(Icons.refresh_rounded,
                          color: AkfeenColors.goldLight),
                      onPressed: () => _syncMushaf(_mushafSurah, {}),
                    ),
                  ],
                ],
              ),
              if (_isStaff) ...[
                const SizedBox(height: 6),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _markToolChip('jali', 'خطأ جلي', Colors.redAccent),
                      const SizedBox(width: 6),
                      _markToolChip('khafi', 'خطأ خفي', Colors.amber),
                      const SizedBox(width: 6),
                      _markToolChip('tajweed', 'تجويد', Colors.lightBlueAccent),
                      const SizedBox(width: 6),
                      _markToolChip('erase', 'مسح', AkfeenColors.muted),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
        Expanded(
          child: _loadingAyahs
              ? const Center(
                  child: CircularProgressIndicator(color: AkfeenColors.gold),
                )
              : _ayahs.isEmpty
                  ? const Center(
                      child: Padding(
                        padding: EdgeInsets.all(24),
                        child: Text(
                          'تعذر تحميل آيات هذه السورة بدون إنترنت. جرّب الفاتحة أو الإخلاص أو الفلق أو الناس.',
                          textAlign: TextAlign.center,
                          style: TextStyle(color: AkfeenColors.muted),
                        ),
                      ),
                    )
                  : SingleChildScrollView(
                      padding: const EdgeInsets.all(14),
                      child: AkfeenCard(
                        borderColor: AkfeenColors.gold.withOpacity(0.35),
                        child: Column(
                          children: [
                            Text(
                              'سورة ${surahMeta.name}',
                              style: const TextStyle(
                                color: AkfeenColors.goldLight,
                                fontSize: 20,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                            if (_mushafSurah != 1 && _mushafSurah != 9)
                              const Padding(
                                padding: EdgeInsets.only(top: 6, bottom: 10),
                                child: Text(
                                  'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
                                  style: TextStyle(
                                    color: AkfeenColors.ivory,
                                    fontSize: 18,
                                  ),
                                ),
                              ),
                            const Divider(),
                            Wrap(
                              spacing: 4,
                              runSpacing: 10,
                              alignment: WrapAlignment.start,
                              textDirection: TextDirection.rtl,
                              children: _ayahs.expand((ayah) {
                                final words = ayah.text
                                    .split(RegExp(r'\s+'))
                                    .where((w) => w.isNotEmpty)
                                    .toList();
                                final widgets = <Widget>[];
                                for (var i = 0; i < words.length; i++) {
                                  final mark =
                                      _mushafMarks['${ayah.numberInSurah}:$i'];
                                  Color? bg;
                                  Color? border;
                                  if (mark == 'jali') {
                                    bg = Colors.red.withOpacity(0.35);
                                    border = Colors.redAccent;
                                  } else if (mark == 'khafi') {
                                    bg = Colors.amber.withOpacity(0.35);
                                    border = Colors.amber;
                                  } else if (mark == 'tajweed') {
                                    bg = Colors.lightBlue.withOpacity(0.3);
                                    border = Colors.lightBlueAccent;
                                  }
                                  widgets.add(
                                    GestureDetector(
                                      onTap: _isStaff
                                          ? () => _handleWordTap(
                                                ayah.numberInSurah,
                                                i,
                                              )
                                          : null,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 4,
                                          vertical: 2,
                                        ),
                                        decoration: BoxDecoration(
                                          color: bg,
                                          borderRadius:
                                              BorderRadius.circular(6),
                                          border: border != null
                                              ? Border.all(color: border)
                                              : null,
                                        ),
                                        child: Text(
                                          words[i],
                                          style: const TextStyle(
                                            color: AkfeenColors.ivory,
                                            fontSize: 20,
                                            height: 1.5,
                                          ),
                                        ),
                                      ),
                                    ),
                                  );
                                }
                                widgets.add(
                                  Container(
                                    width: 26,
                                    height: 26,
                                    alignment: Alignment.center,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: AkfeenColors.bg,
                                      border: Border.all(
                                        color:
                                            AkfeenColors.gold.withOpacity(0.6),
                                      ),
                                    ),
                                    child: Text(
                                      '${ayah.numberInSurah}',
                                      style: const TextStyle(
                                        color: AkfeenColors.goldLight,
                                        fontSize: 11,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                  ),
                                );
                                return widgets;
                              }).toList(),
                            ),
                          ],
                        ),
                      ),
                    ),
        ),
      ],
    );
  }

  Widget _markToolChip(String id, String label, Color color) {
    final selected = _activeMarkTool == id;
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      selectedColor: color.withOpacity(0.35),
      labelStyle: TextStyle(
        color: selected ? AkfeenColors.ivory : color,
        fontSize: 11,
        fontWeight: FontWeight.w700,
      ),
      onSelected: (_) => setState(() => _activeMarkTool = id),
    );
  }

  Widget _buildWhiteboardStage() {
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          color: const Color(0xFF102A1B),
          child: Row(
            children: [
              const Icon(Icons.draw_rounded,
                  color: AkfeenColors.goldLight, size: 18),
              const SizedBox(width: 8),
              const Text(
                'السبورة التفاعلية',
                style: TextStyle(
                  color: AkfeenColors.ivory,
                  fontWeight: FontWeight.w800,
                  fontSize: 12,
                ),
              ),
              const Spacer(),
              for (final hex in const ['#E2C06E', '#34D399', '#F87171', '#F0E6D3'])
                GestureDetector(
                  onTap: () => setState(() => _wbColor = hex),
                  child: Container(
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    width: 22,
                    height: 22,
                    decoration: BoxDecoration(
                      color: _hexToColor(hex),
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: _wbColor == hex
                            ? Colors.white
                            : Colors.transparent,
                        width: 2,
                      ),
                    ),
                  ),
                ),
              if (_isStaff)
                IconButton(
                  tooltip: 'مسح السبورة',
                  icon: const Icon(Icons.delete_outline_rounded,
                      color: AkfeenColors.danger),
                  onPressed: () {
                    setState(() => _wbStrokes.clear());
                    _sendWs({'type': 'whiteboard-clear'});
                  },
                ),
            ],
          ),
        ),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: LayoutBuilder(
                builder: (_, constraints) {
                  final size = Size(constraints.maxWidth, constraints.maxHeight);
                  return GestureDetector(
                    onPanStart: (details) {
                      if (size.width <= 0 || size.height <= 0) return;
                      _lastPanNorm = Offset(
                        (details.localPosition.dx / size.width).clamp(0.0, 1.0),
                        (details.localPosition.dy / size.height).clamp(0.0, 1.0),
                      );
                    },
                    onPanUpdate: (details) {
                      if (_lastPanNorm == null ||
                          size.width <= 0 ||
                          size.height <= 0) {
                        return;
                      }
                      final next = Offset(
                        (details.localPosition.dx / size.width).clamp(0.0, 1.0),
                        (details.localPosition.dy / size.height).clamp(0.0, 1.0),
                      );
                      final stroke = WhiteboardStroke(
                        fromX: _lastPanNorm!.dx,
                        fromY: _lastPanNorm!.dy,
                        toX: next.dx,
                        toY: next.dy,
                        color: _wbColor,
                        width: 4.0,
                      );
                      _lastPanNorm = next;
                      setState(() {
                        if (_wbStrokes.length >= _maxStrokes) {
                          _wbStrokes.removeAt(0);
                        }
                        _wbStrokes.add(stroke);
                      });
                      _sendWs({
                        'type': 'whiteboard-stroke',
                        'fromX': stroke.fromX,
                        'fromY': stroke.fromY,
                        'toX': stroke.toX,
                        'toY': stroke.toY,
                        'color': stroke.color,
                        'width': stroke.width,
                      });
                    },
                    onPanEnd: (_) => _lastPanNorm = null,
                    child: Container(
                      color: const Color(0xFF0A1A11),
                      child: CustomPaint(
                        painter: _WhiteboardPainter(_wbStrokes),
                        size: Size.infinite,
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildBottomDock() {
    return Container(
      padding: EdgeInsets.only(
        left: 10,
        right: 10,
        top: 10,
        bottom: MediaQuery.of(context).padding.bottom + 10,
      ),
      decoration: BoxDecoration(
        color: AkfeenColors.surfaceDark,
        border: Border(
          top: BorderSide(color: AkfeenColors.gold.withOpacity(0.2)),
        ),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: [
          _roundControl(
            icon: _audioEnabled ? Icons.mic_rounded : Icons.mic_off_rounded,
            active: _audioEnabled,
            onTap: _hasAudioTrack ? _toggleAudio : null,
          ),
          _roundControl(
            icon: _videoEnabled
                ? Icons.videocam_rounded
                : Icons.videocam_off_rounded,
            active: _videoEnabled,
            onTap: _hasVideoTrack ? _toggleVideo : null,
          ),
          if (_hasVideoTrack)
            _roundControl(
              icon: Icons.cameraswitch_rounded,
              active: true,
              onTap: _switchCamera,
            ),
          _roundControl(
            icon: Icons.front_hand_rounded,
            active: _handRaised,
            activeColor: AkfeenColors.gold,
            onTap: _toggleHand,
          ),
          Stack(
            clipBehavior: Clip.none,
            children: [
              _roundControl(
                icon: Icons.chat_bubble_outline_rounded,
                active: true,
                onTap: _openChatSheet,
              ),
              if (_unreadChat > 0)
                Positioned(
                  top: -2,
                  right: -2,
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: const BoxDecoration(
                      color: AkfeenColors.danger,
                      shape: BoxShape.circle,
                    ),
                    child: Text(
                      '$_unreadChat',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 9,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          _roundControl(
            icon: Icons.call_end_rounded,
            active: false,
            danger: true,
            onTap: _leaveRoom,
          ),
        ],
      ),
    );
  }

  Widget _roundControl({
    required IconData icon,
    required bool active,
    bool danger = false,
    Color? activeColor,
    VoidCallback? onTap,
  }) {
    final bg = danger
        ? AkfeenColors.danger
        : onTap == null
            ? AkfeenColors.bg.withOpacity(0.45)
            : active
                ? (activeColor ?? AkfeenColors.gold.withOpacity(0.22))
                : AkfeenColors.danger.withOpacity(0.25);
    final fg = danger
        ? Colors.white
        : onTap == null
            ? AkfeenColors.muted
            : active
                ? (activeColor != null ? AkfeenColors.bg : AkfeenColors.goldLight)
                : AkfeenColors.danger;
    return Material(
      color: bg,
      shape: const CircleBorder(),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Icon(icon, color: fg, size: 22),
        ),
      ),
    );
  }
}

Color _hexToColor(String hex) {
  final cleaned = hex.replaceAll('#', '');
  final value = int.tryParse(cleaned, radix: 16);
  if (value == null) return AkfeenColors.goldLight;
  return Color(cleaned.length == 6 ? (0xFF000000 | value) : value);
}

class _WhiteboardPainter extends CustomPainter {
  final List<WhiteboardStroke> strokes;

  const _WhiteboardPainter(this.strokes);

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    for (final s in strokes) {
      paint
        ..color = _hexToColor(s.color)
        ..strokeWidth = s.width;
      canvas.drawLine(
        Offset(s.fromX * size.width, s.fromY * size.height),
        Offset(s.toX * size.width, s.toY * size.height),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _WhiteboardPainter oldDelegate) => true;
}
