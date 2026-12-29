int _asInt(dynamic v, [int fallback = 0]) {
  if (v is int) return v;
  if (v is num) return v.toInt();
  return int.tryParse(v?.toString() ?? '') ?? fallback;
}

double _asDouble(dynamic v, [double fallback = 0.0]) {
  if (v is double) return v;
  if (v is num) return v.toDouble();
  return double.tryParse(v?.toString() ?? '') ?? fallback;
}

class AuthUser {
  final int id;
  final String name;
  final String email;
  final String? phone;
  final String role;
  final bool isActive;
  final String? createdAt;

  const AuthUser({
    required this.id,
    required this.name,
    required this.email,
    this.phone,
    required this.role,
    this.isActive = true,
    this.createdAt,
  });

  factory AuthUser.fromJson(Map<String, dynamic> j) => AuthUser(
        id: _asInt(j['id']),
        name: (j['name'] ?? '').toString(),
        email: (j['email'] ?? '').toString(),
        phone: j['phone']?.toString(),
        role: (j['role'] ?? 'student').toString(),
        isActive: j['isActive'] is bool ? j['isActive'] as bool : true,
        createdAt: j['createdAt']?.toString(),
      );
}

class StudentProfile {
  final int id;
  final String name;
  final String email;
  final String level;
  final int currentJuz;
  final String currentSurah;
  final int streak;
  final int bestStreak;
  final int totalSessions;

  const StudentProfile({
    required this.id,
    required this.name,
    required this.email,
    required this.level,
    required this.currentJuz,
    required this.currentSurah,
    required this.streak,
    required this.bestStreak,
    required this.totalSessions,
  });

  factory StudentProfile.fromJson(Map<String, dynamic> j) => StudentProfile(
        id: _asInt(j['id']),
        name: (j['name'] ?? '').toString(),
        email: (j['email'] ?? '').toString(),
        level: (j['level'] ?? 'مبتدئ').toString(),
        currentJuz: _asInt(j['currentJuz'], 1),
        currentSurah: (j['currentSurah'] ?? 'الفاتحة').toString(),
        streak: _asInt(j['streak']),
        bestStreak: _asInt(j['bestStreak']),
        totalSessions: _asInt(j['totalSessions']),
      );
}

class TeacherStudentItem {
  final int id;
  final String name;
  final String email;
  final String level;
  final String currentSurah;
  final int streak;
  final int totalSessions;
  final int totalJuzMemorized;
  final double hifzPct;

  const TeacherStudentItem({
    required this.id,
    required this.name,
    required this.email,
    required this.level,
    required this.currentSurah,
    required this.streak,
    required this.totalSessions,
    required this.totalJuzMemorized,
    required this.hifzPct,
  });

  factory TeacherStudentItem.fromJson(Map<String, dynamic> j) =>
      TeacherStudentItem(
        id: _asInt(j['id']),
        name: (j['name'] ?? '').toString(),
        email: (j['email'] ?? '').toString(),
        level: (j['level'] ?? 'مبتدئ').toString(),
        currentSurah: (j['currentSurah'] ?? 'الفاتحة').toString(),
        streak: _asInt(j['streak']),
        totalSessions: _asInt(j['totalSessions']),
        totalJuzMemorized: _asInt(j['totalJuzMemorized']),
        hifzPct: _asDouble(j['hifzPct']),
      );
}

class TeacherProfile {
  final int id;
  final String name;
  final String email;
  final String? specialization;
  final int rating;
  final int totalStudents;
  final int sessionCount;

  const TeacherProfile({
    required this.id,
    required this.name,
    required this.email,
    this.specialization,
    required this.rating,
    required this.totalStudents,
    required this.sessionCount,
  });

  factory TeacherProfile.fromJson(Map<String, dynamic> j) => TeacherProfile(
        id: _asInt(j['id']),
        name: (j['name'] ?? '').toString(),
        email: (j['email'] ?? '').toString(),
        specialization: j['specialization']?.toString(),
        rating: _asInt(j['rating']),
        totalStudents: _asInt(j['totalStudents']),
        sessionCount: _asInt(j['sessionCount']),
      );
}

class SessionItem {
  final int id;
  final String scheduledAt;
  final int durationMinutes;
  final String? surah;
  final String status;
  final String? teacherName;
  final String? studentName;
  final String? teacherNotes;
  final String? meetingRoom;

  const SessionItem({
    required this.id,
    required this.scheduledAt,
    required this.durationMinutes,
    this.surah,
    required this.status,
    this.teacherName,
    this.studentName,
    this.teacherNotes,
    this.meetingRoom,
  });

  factory SessionItem.fromJson(Map<String, dynamic> j) => SessionItem(
        id: _asInt(j['id']),
        scheduledAt: (j['scheduledAt'] ?? '').toString(),
        durationMinutes: _asInt(j['durationMinutes'], 45),
        surah: j['surah']?.toString(),
        status: (j['status'] ?? 'scheduled').toString(),
        teacherName: j['teacherName']?.toString(),
        studentName: j['studentName']?.toString(),
        teacherNotes: j['teacherNotes']?.toString(),
        meetingRoom: j['meetingRoom']?.toString(),
      );
}

class HomeworkItem {
  final int id;
  final String title;
  final String? surah;
  final String? instructions;
  final String? dueDate;
  final String status;
  final bool audioRequired;
  final String? teacherFeedback;

  const HomeworkItem({
    required this.id,
    required this.title,
    this.surah,
    this.instructions,
    this.dueDate,
    required this.status,
    this.audioRequired = false,
    this.teacherFeedback,
  });

  factory HomeworkItem.fromJson(Map<String, dynamic> j) => HomeworkItem(
        id: _asInt(j['id']),
        title: (j['title'] ?? '').toString(),
        surah: j['surah']?.toString(),
        instructions: j['instructions']?.toString(),
        dueDate: j['dueDate']?.toString(),
        status: (j['status'] ?? 'معلق').toString(),
        audioRequired: j['audioRequired'] == true,
        teacherFeedback: j['teacherFeedback']?.toString(),
      );
}

class EvaluationItem {
  final int id;
  final int tajweedScore;
  final int memorizationScore;
  final int attentionScore;
  final String? comment;
  final String? createdAt;

  const EvaluationItem({
    required this.id,
    required this.tajweedScore,
    required this.memorizationScore,
    required this.attentionScore,
    this.comment,
    this.createdAt,
  });

  factory EvaluationItem.fromJson(Map<String, dynamic> j) => EvaluationItem(
        id: _asInt(j['id']),
        tajweedScore: _asInt(j['tajweedScore']),
        memorizationScore: _asInt(j['memorizationScore']),
        attentionScore: _asInt(j['attentionScore']),
        comment: j['comment']?.toString(),
        createdAt: j['createdAt']?.toString(),
      );
}

class MemorizationProgress {
  final String currentSurah;
  final int totalJuzMemorized;
  final double hifzPct;

  const MemorizationProgress({
    required this.currentSurah,
    required this.totalJuzMemorized,
    required this.hifzPct,
  });

  factory MemorizationProgress.fromJson(Map<String, dynamic> j) =>
      MemorizationProgress(
        currentSurah: (j['currentSurah'] ?? 'الفاتحة').toString(),
        totalJuzMemorized: _asInt(j['totalJuzMemorized']),
        hifzPct: _asDouble(j['hifzPct']),
      );
}

class SurahProgressItem {
  final int surahNumber;
  final String status;
  final int pct;

  const SurahProgressItem({
    required this.surahNumber,
    required this.status,
    required this.pct,
  });

  factory SurahProgressItem.fromJson(Map<String, dynamic> j) =>
      SurahProgressItem(
        surahNumber: _asInt(j['surahNumber']),
        status: (j['status'] ?? 'not_started').toString(),
        pct: _asInt(j['pct']),
      );
}

class HifzPlan {
  final String goalTitle;
  final int targetSurahStart;
  final int targetSurahEnd;
  final String dailyNewPages;
  final String dailyNearReviewPages;
  final String dailyFarReviewPages;
  final int targetDays;
  final int completedDays;
  final String? lastCheckinDate;

  const HifzPlan({
    required this.goalTitle,
    required this.targetSurahStart,
    required this.targetSurahEnd,
    required this.dailyNewPages,
    required this.dailyNearReviewPages,
    required this.dailyFarReviewPages,
    required this.targetDays,
    required this.completedDays,
    this.lastCheckinDate,
  });

  factory HifzPlan.fromJson(Map<String, dynamic> j) => HifzPlan(
        goalTitle: (j['goalTitle'] ?? 'خطة حفظ جزء عمّ').toString(),
        targetSurahStart: _asInt(j['targetSurahStart'], 78),
        targetSurahEnd: _asInt(j['targetSurahEnd'], 114),
        dailyNewPages: (j['dailyNewPages'] ?? '0.5').toString(),
        dailyNearReviewPages: (j['dailyNearReviewPages'] ?? '2').toString(),
        dailyFarReviewPages: (j['dailyFarReviewPages'] ?? '5').toString(),
        targetDays: _asInt(j['targetDays'], 30),
        completedDays: _asInt(j['completedDays']),
        lastCheckinDate: j['lastCheckinDate']?.toString(),
      );
}

class CertificateItem {
  final int id;
  final String title;
  final String grade;
  final String verificationCode;
  final String? studentName;
  final String? issuedAt;

  const CertificateItem({
    required this.id,
    required this.title,
    required this.grade,
    required this.verificationCode,
    this.studentName,
    this.issuedAt,
  });

  factory CertificateItem.fromJson(Map<String, dynamic> j) => CertificateItem(
        id: _asInt(j['id']),
        title: (j['title'] ?? '').toString(),
        grade: (j['grade'] ?? '').toString(),
        verificationCode: (j['verificationCode'] ?? '').toString(),
        studentName: j['studentName']?.toString(),
        issuedAt: j['issuedAt']?.toString(),
      );
}

class RichNotification {
  final int id;
  final int userId;
  final String type;
  final String title;
  final String body;
  final String priority;
  final String? actionUrl;
  final String? actionLabel;
  final int? campaignId;
  final String? couponCode;
  final bool read;
  final String createdAt;

  const RichNotification({
    required this.id,
    required this.userId,
    required this.type,
    required this.title,
    required this.body,
    this.priority = 'normal',
    this.actionUrl,
    this.actionLabel,
    this.campaignId,
    this.couponCode,
    required this.read,
    required this.createdAt,
  });

  factory RichNotification.fromJson(Map<String, dynamic> j) => RichNotification(
        id: _asInt(j['id']),
        userId: _asInt(j['userId']),
        type: (j['type'] ?? 'info').toString(),
        title: (j['title'] ?? '').toString(),
        body: (j['body'] ?? '').toString(),
        priority: (j['priority'] ?? 'normal').toString(),
        actionUrl: j['actionUrl']?.toString(),
        actionLabel: j['actionLabel']?.toString(),
        campaignId: j['campaignId'] == null ? null : _asInt(j['campaignId']),
        couponCode: j['couponCode']?.toString(),
        read: j['read'] == true,
        createdAt: (j['createdAt'] ?? '').toString(),
      );
}

class NotificationPreferences {
  final bool inAppEnabled;
  final bool emailEnabled;
  final bool whatsappEnabled;
  final bool promotionsEnabled;
  final bool sessionRemindersEnabled;
  final bool billingAlertsEnabled;

  const NotificationPreferences({
    this.inAppEnabled = true,
    this.emailEnabled = true,
    this.whatsappEnabled = true,
    this.promotionsEnabled = true,
    this.sessionRemindersEnabled = true,
    this.billingAlertsEnabled = true,
  });

  factory NotificationPreferences.fromJson(Map<String, dynamic> j) =>
      NotificationPreferences(
        inAppEnabled: j['inAppEnabled'] != false,
        emailEnabled: j['emailEnabled'] != false,
        whatsappEnabled: j['whatsappEnabled'] != false,
        promotionsEnabled: j['promotionsEnabled'] != false,
        sessionRemindersEnabled: j['sessionRemindersEnabled'] != false,
        billingAlertsEnabled: j['billingAlertsEnabled'] != false,
      );

  Map<String, dynamic> toJson() => {
        'inAppEnabled': inAppEnabled,
        'emailEnabled': emailEnabled,
        'whatsappEnabled': whatsappEnabled,
        'promotionsEnabled': promotionsEnabled,
        'sessionRemindersEnabled': sessionRemindersEnabled,
        'billingAlertsEnabled': billingAlertsEnabled,
      };
}

class PackageItem {
  final int id;
  final String name;
  final String? description;
  final int sessionsPerWeek;
  final int sessionDurationMinutes;
  final double priceMonthly;

  const PackageItem({
    required this.id,
    required this.name,
    this.description,
    required this.sessionsPerWeek,
    required this.sessionDurationMinutes,
    required this.priceMonthly,
  });

  factory PackageItem.fromJson(Map<String, dynamic> j) => PackageItem(
        id: _asInt(j['id']),
        name: (j['name'] ?? '').toString(),
        description: j['description']?.toString(),
        sessionsPerWeek: _asInt(j['sessionsPerWeek'], 3),
        sessionDurationMinutes: _asInt(j['sessionDurationMinutes'], 45),
        priceMonthly: _asDouble(j['priceMonthly']),
      );
}

class SubscriptionItem {
  final int id;
  final String studentName;
  final String packageName;
  final double priceMonthly;
  final String status;
  final String? endDate;

  const SubscriptionItem({
    required this.id,
    required this.studentName,
    required this.packageName,
    required this.priceMonthly,
    required this.status,
    this.endDate,
  });

  factory SubscriptionItem.fromJson(Map<String, dynamic> j) => SubscriptionItem(
        id: _asInt(j['id']),
        studentName: (j['studentName'] ?? '').toString(),
        packageName: (j['packageName'] ?? '').toString(),
        priceMonthly: _asDouble(j['priceMonthly']),
        status: (j['status'] ?? 'pending_payment').toString(),
        endDate: j['endDate']?.toString(),
      );
}

class PaymentItem {
  final int id;
  final String invoiceNumber;
  final String? packageName;
  final double amount;
  final String? couponCode;
  final double discountAmount;
  final String status;
  final String? createdAt;

  const PaymentItem({
    required this.id,
    required this.invoiceNumber,
    this.packageName,
    required this.amount,
    this.couponCode,
    this.discountAmount = 0,
    required this.status,
    this.createdAt,
  });

  factory PaymentItem.fromJson(Map<String, dynamic> j) => PaymentItem(
        id: _asInt(j['id']),
        invoiceNumber: (j['invoiceNumber'] ?? '').toString(),
        packageName: j['packageName']?.toString(),
        amount: _asDouble(j['amount']),
        couponCode: j['couponCode']?.toString(),
        discountAmount: _asDouble(j['discountAmount']),
        status: (j['status'] ?? 'pending').toString(),
        createdAt: j['createdAt']?.toString(),
      );
}

class CouponValidation {
  final String code;
  final String title;
  final double originalAmount;
  final double discountAmount;
  final double finalAmount;

  const CouponValidation({
    required this.code,
    required this.title,
    required this.originalAmount,
    required this.discountAmount,
    required this.finalAmount,
  });

  factory CouponValidation.fromJson(Map<String, dynamic> j) {
    final c = (j['coupon'] as Map?) ?? const {};
    return CouponValidation(
      code: (c['code'] ?? '').toString(),
      title: (c['title'] ?? '').toString(),
      originalAmount: _asDouble(j['originalAmount']),
      discountAmount: _asDouble(j['discountAmount']),
      finalAmount: _asDouble(j['finalAmount']),
    );
  }
}

class MessageContact {
  final int id;
  final String name;
  final String role;
  final int unreadCount;

  const MessageContact({
    required this.id,
    required this.name,
    required this.role,
    this.unreadCount = 0,
  });

  factory MessageContact.fromJson(Map<String, dynamic> j) => MessageContact(
        id: _asInt(j['id']),
        name: (j['name'] ?? '').toString(),
        role: (j['role'] ?? 'student').toString(),
        unreadCount: _asInt(j['unreadCount']),
      );
}

class ChatMessage {
  final int id;
  final int senderId;
  final int receiverId;
  final String content;
  final String createdAt;

  const ChatMessage({
    required this.id,
    required this.senderId,
    required this.receiverId,
    required this.content,
    required this.createdAt,
  });

  factory ChatMessage.fromJson(Map<String, dynamic> j) => ChatMessage(
        id: _asInt(j['id']),
        senderId: _asInt(j['senderId']),
        receiverId: _asInt(j['receiverId']),
        content: (j['content'] ?? j['body'] ?? '').toString(),
        createdAt: (j['createdAt'] ?? '').toString(),
      );
}

class ChildItem {
  final int id;
  final String name;
  final String level;
  final String currentSurah;
  final int streak;

  const ChildItem({
    required this.id,
    required this.name,
    required this.level,
    required this.currentSurah,
    required this.streak,
  });

  factory ChildItem.fromJson(Map<String, dynamic> j) => ChildItem(
        id: _asInt(j['id']),
        name: (j['name'] ?? '').toString(),
        level: (j['level'] ?? 'مبتدئ').toString(),
        currentSurah: (j['currentSurah'] ?? 'الفاتحة').toString(),
        streak: _asInt(j['streak']),
      );
}

class AdminStats {
  final int totalStudents;
  final int totalTeachers;
  final int totalSessions;
  final int activeSubscriptions;

  const AdminStats({
    required this.totalStudents,
    required this.totalTeachers,
    required this.totalSessions,
    required this.activeSubscriptions,
  });

  factory AdminStats.fromJson(Map<String, dynamic> j) => AdminStats(
        totalStudents: _asInt(j['totalStudents']),
        totalTeachers: _asInt(j['totalTeachers']),
        totalSessions: _asInt(j['totalSessions']),
        activeSubscriptions: _asInt(j['activeSubscriptions']),
      );
}

class NotificationOverview {
  final int totalSent;
  final int readRatePct;
  final int campaignsSent;
  final int campaignsScheduled;
  final int activeCoupons;
  final int totalCouponUses;
  final int expiring7d;
  final int expiring3d;
  final int expired;
  final int inactive14d;

  const NotificationOverview({
    required this.totalSent,
    required this.readRatePct,
    required this.campaignsSent,
    required this.campaignsScheduled,
    required this.activeCoupons,
    required this.totalCouponUses,
    required this.expiring7d,
    required this.expiring3d,
    required this.expired,
    required this.inactive14d,
  });

  factory NotificationOverview.fromJson(Map<String, dynamic> j) {
    final k = (j['kpis'] as Map?) ?? const {};
    final s = (j['segments'] as Map?) ?? const {};
    return NotificationOverview(
      totalSent: _asInt(k['totalNotificationsSent']),
      readRatePct: _asInt(k['readRatePct']),
      campaignsSent: _asInt(k['campaignsSent']),
      campaignsScheduled: _asInt(k['campaignsScheduled']),
      activeCoupons: _asInt(k['activeCoupons']),
      totalCouponUses: _asInt(k['totalCouponUses']),
      expiring7d: _asInt(s['expiring7d']),
      expiring3d: _asInt(s['expiring3d']),
      expired: _asInt(s['expired']),
      inactive14d: _asInt(s['inactive14d']),
    );
  }
}

class CampaignSummary {
  final int id;
  final String name;
  final String category;
  final String status;
  final int targetCount;
  final int inAppSent;
  final int readRatePct;
  final String? couponCode;

  const CampaignSummary({
    required this.id,
    required this.name,
    required this.category,
    required this.status,
    required this.targetCount,
    required this.inAppSent,
    required this.readRatePct,
    this.couponCode,
  });

  factory CampaignSummary.fromJson(Map<String, dynamic> j) {
    final c = j['coupon'] as Map?;
    return CampaignSummary(
      id: _asInt(j['id']),
      name: (j['name'] ?? '').toString(),
      category: (j['category'] ?? 'announcement').toString(),
      status: (j['status'] ?? 'draft').toString(),
      targetCount: _asInt(j['targetCount']),
      inAppSent: _asInt(j['inAppSent']),
      readRatePct: _asInt(j['readRatePct']),
      couponCode: c?['code']?.toString(),
    );
  }
}

class DiscountCoupon {
  final int id;
  final String code;
  final String title;
  final String discountLabel;
  final int usedCount;
  final int? maxUses;
  final bool isActive;

  const DiscountCoupon({
    required this.id,
    required this.code,
    required this.title,
    required this.discountLabel,
    required this.usedCount,
    this.maxUses,
    required this.isActive,
  });

  factory DiscountCoupon.fromJson(Map<String, dynamic> j) => DiscountCoupon(
        id: _asInt(j['id']),
        code: (j['code'] ?? '').toString(),
        title: (j['title'] ?? '').toString(),
        discountLabel: (j['discountLabel'] ?? '').toString(),
        usedCount: _asInt(j['usedCount']),
        maxUses: j['maxUses'] == null ? null : _asInt(j['maxUses']),
        isActive: j['isActive'] != false,
      );
}

class AutomationRuleItem {
  final int id;
  final String name;
  final String description;
  final int thresholdDays;
  final int cooldownDays;
  final bool isEnabled;
  final int totalTriggered;

  const AutomationRuleItem({
    required this.id,
    required this.name,
    required this.description,
    required this.thresholdDays,
    required this.cooldownDays,
    required this.isEnabled,
    required this.totalTriggered,
  });

  factory AutomationRuleItem.fromJson(Map<String, dynamic> j) =>
      AutomationRuleItem(
        id: _asInt(j['id']),
        name: (j['name'] ?? '').toString(),
        description: (j['description'] ?? '').toString(),
        thresholdDays: _asInt(j['thresholdDays'], 7),
        cooldownDays: _asInt(j['cooldownDays'], 7),
        isEnabled: j['isEnabled'] == true,
        totalTriggered: _asInt(j['totalTriggered']),
      );
}

class AiWordFeedback {
  final String expected;
  final String? spoken;
  final String status;

  const AiWordFeedback({
    required this.expected,
    this.spoken,
    required this.status,
  });

  factory AiWordFeedback.fromJson(Map<String, dynamic> j) => AiWordFeedback(
        expected: (j['expected'] ?? '').toString(),
        spoken: j['spoken']?.toString(),
        status: (j['status'] ?? 'correct').toString(),
      );
}

class AiAlignmentResult {
  final int accuracyPct;
  final int mistakesCount;
  final String engine;
  final List<AiWordFeedback> words;

  const AiAlignmentResult({
    required this.accuracyPct,
    required this.mistakesCount,
    required this.engine,
    required this.words,
  });

  factory AiAlignmentResult.fromJson(Map<String, dynamic> j) {
    final rawWords = (j['words'] ?? j['alignment'] ?? []) as List;
    return AiAlignmentResult(
      accuracyPct: _asInt(j['accuracyPct']),
      mistakesCount: _asInt(j['mistakesCount']),
      engine: (j['engine'] ?? 'browser_align').toString(),
      words: rawWords
          .whereType<Map>()
          .map((w) => AiWordFeedback.fromJson(Map<String, dynamic>.from(w)))
          .toList(),
    );
  }
}

class ClassroomRoomInfo {
  final int sessionId;
  final String meetingRoom;
  final String provider;
  final String wsPath;
  final List<Map<String, dynamic>> iceServers;
  final String displayName;
  final String role;
  final String status;
  final String? surah;
  final String? scheduledAt;
  final int durationMinutes;
  final String? studentName;
  final String? teacherName;
  final String? teacherNotes;
  final String? homeworkAssigned;

  const ClassroomRoomInfo({
    required this.sessionId,
    required this.meetingRoom,
    required this.provider,
    required this.wsPath,
    required this.iceServers,
    required this.displayName,
    required this.role,
    required this.status,
    this.surah,
    this.scheduledAt,
    required this.durationMinutes,
    this.studentName,
    this.teacherName,
    this.teacherNotes,
    this.homeworkAssigned,
  });

  static const List<Map<String, dynamic>> defaultIceServers = [
    {
      'urls': [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
      ],
    },
  ];

  factory ClassroomRoomInfo.fromJson(Map<String, dynamic> j) {
    final rawIce = (j['iceServers'] as List?) ?? const [];
    final parsedIce = rawIce
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    return ClassroomRoomInfo(
      sessionId: _asInt(j['sessionId']),
      meetingRoom: (j['meetingRoom'] ?? '').toString(),
      provider: (j['provider'] ?? 'webrtc').toString(),
      wsPath: (j['wsPath'] ?? '/api/ws/classroom?sessionId=${_asInt(j['sessionId'])}')
          .toString(),
      iceServers: parsedIce.isNotEmpty ? parsedIce : defaultIceServers,
      displayName: (j['displayName'] ?? 'مشارك').toString(),
      role: (j['role'] ?? 'student').toString(),
      status: (j['status'] ?? 'scheduled').toString(),
      surah: j['surah']?.toString(),
      scheduledAt: j['scheduledAt']?.toString(),
      durationMinutes: _asInt(j['durationMinutes'], 45),
      studentName: j['studentName']?.toString(),
      teacherName: j['teacherName']?.toString(),
      teacherNotes: j['teacherNotes']?.toString(),
      homeworkAssigned: j['homeworkAssigned']?.toString(),
    );
  }
}

class ClassroomPeer {
  final String peerId;
  final int userId;
  final String name;
  final String role;
  final bool audioEnabled;
  final bool videoEnabled;
  final bool screenSharing;
  final bool handRaised;

  const ClassroomPeer({
    required this.peerId,
    required this.userId,
    required this.name,
    required this.role,
    this.audioEnabled = true,
    this.videoEnabled = true,
    this.screenSharing = false,
    this.handRaised = false,
  });

  factory ClassroomPeer.fromJson(Map<String, dynamic> j) => ClassroomPeer(
        peerId: (j['peerId'] ?? '').toString(),
        userId: _asInt(j['userId']),
        name: (j['name'] ?? 'مشارك').toString(),
        role: (j['role'] ?? 'student').toString(),
        audioEnabled: j['audioEnabled'] != false,
        videoEnabled: j['videoEnabled'] != false,
        screenSharing: j['screenSharing'] == true,
        handRaised: j['handRaised'] == true,
      );

  ClassroomPeer copyWith({
    bool? audioEnabled,
    bool? videoEnabled,
    bool? screenSharing,
    bool? handRaised,
  }) =>
      ClassroomPeer(
        peerId: peerId,
        userId: userId,
        name: name,
        role: role,
        audioEnabled: audioEnabled ?? this.audioEnabled,
        videoEnabled: videoEnabled ?? this.videoEnabled,
        screenSharing: screenSharing ?? this.screenSharing,
        handRaised: handRaised ?? this.handRaised,
      );
}

class ClassroomChatMessage {
  final String id;
  final String fromPeerId;
  final int userId;
  final String name;
  final String role;
  final String text;
  final String timestamp;

  const ClassroomChatMessage({
    required this.id,
    required this.fromPeerId,
    required this.userId,
    required this.name,
    required this.role,
    required this.text,
    required this.timestamp,
  });

  factory ClassroomChatMessage.fromJson(Map<String, dynamic> j) =>
      ClassroomChatMessage(
        id: (j['id'] ?? DateTime.now().millisecondsSinceEpoch).toString(),
        fromPeerId: (j['fromPeerId'] ?? '').toString(),
        userId: _asInt(j['userId']),
        name: (j['name'] ?? 'مشارك').toString(),
        role: (j['role'] ?? '').toString(),
        text: (j['text'] ?? '').toString(),
        timestamp: (j['timestamp'] ?? DateTime.now().toIso8601String()).toString(),
      );
}

class WhiteboardStroke {
  final double fromX;
  final double fromY;
  final double toX;
  final double toY;
  final String color;
  final double width;

  const WhiteboardStroke({
    required this.fromX,
    required this.fromY,
    required this.toX,
    required this.toY,
    required this.color,
    required this.width,
  });

  factory WhiteboardStroke.fromJson(Map<String, dynamic> j) => WhiteboardStroke(
        fromX: _asDouble(j['fromX']).clamp(0.0, 1.0),
        fromY: _asDouble(j['fromY']).clamp(0.0, 1.0),
        toX: _asDouble(j['toX']).clamp(0.0, 1.0),
        toY: _asDouble(j['toY']).clamp(0.0, 1.0),
        color: (j['color'] ?? '#E2C06E').toString(),
        width: _asDouble(j['width'], 4.0).clamp(1.0, 24.0),
      );
}
