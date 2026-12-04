export type GuideModule =
  | "invoice"
  | "quotation"
  | "signature"
  | "user"
  | "role"
  | "sales"
  | "newsletter";

export type UserGuide = {
  id: string;
  module: GuideModule;
  title: string;
  description: string;
  steps: string[];
  tips?: string[];
  warnings?: string[];
  permissions?: string[];
  roles?: string[];
  superAdminOnly?: boolean;
};

export const GUIDE_MODULES: Record<
  GuideModule,
  {
    title: string;
    description: string;
    href: string;
  }
> = {
  sales: {
    title: "Sales Performance",
    description:
      "Performa Sales, atribusi Order dan Quotation, serta leaderboard.",
    href: "/admin-sales/dashboard",
  },
  invoice: {
    title: "Invoice Management",
    description:
      "Pembuatan tagihan, pembayaran, penandatangan, dan pencetakan Invoice.",
    href: "/admin-invoice/invoices",
  },

  quotation: {
    title: "Quotation Management",
    description: "Pembuatan dan pengelolaan penawaran harga kepada client.",
    href: "/admin-invoice/quotations",
  },

  signature: {
    title: "Account & Signature",
    description: "Pengaturan tanda tangan pribadi untuk dokumen perusahaan.",
    href: "/account/signature",
  },

  user: {
    title: "User Management",
    description: "Pengelolaan akun administrator dan undangan aktivasi.",
    href: "/super-admin/users",
  },

  role: {
    title: "Roles & Permissions",
    description: "Pengaturan role serta hak akses administrator.",
    href: "/super-admin/users/roles",
  },
  newsletter: {
    title: "Newsletter Management",
    description:
      "Pengelolaan subscriber, status langganan, persetujuan marketing, dan export data newsletter.",
    href: "/super-admin/newsletter-subscribers",
  },
};

export const USER_GUIDES: UserGuide[] = [
  {
    id: "sales-personal-dashboard",
    module: "sales",
    title: "Cara Membaca My Sales Dashboard",
    description:
      "Melihat performa pribadi, omzet, order, customer, dan konversi quotation.",
    roles: ["ADMIN_SALES"],
    steps: [
      "Login sebagai Admin Sales.",
      "Buka My Sales Dashboard pada sidebar.",
      "Pilih periode dan mata uang, lalu klik Apply Filter.",
      "Periksa Sales Overview, Quotation Performance dan grafik.",
      "Pastikan setiap Order dan Quotation memiliki Sales Owner yang tepat.",
    ],
    warnings: [
      "Tanda tangan bukan penentu kredit penjualan.",
      "Hubungi Super Admin jika Sales Owner tidak sesuai.",
    ],
  },
  {
    id: "sales-owner-management",
    module: "sales",
    title: "Cara Mengubah Sales Owner dan Membaca Sales Performance",
    description:
      "Mengatur atribusi transaksi dan membandingkan performa Admin Sales.",
    superAdminOnly: true,
    steps: [
      "Buka Main Dashboard lalu tab Sales Performance.",
      "Gunakan Date Filter, Sales dan Currency.",
      "Klik nama Sales di leaderboard untuk melihat performa individu.",
      "Untuk memperbaiki atribusi, buka detail Order atau Quotation.",
      "Klik Change Sales Owner, pilih Sales yang benar, isi alasan minimal 10 karakter, lalu simpan.",
      "Muat ulang dashboard dan periksa perubahan.",
    ],
    warnings: [
      "Penggantian owner dapat mengubah laporan historis.",
      "Penggantian penandatangan tidak mengubah owner.",
      "Owner dokumen yang terkait tidak otomatis berubah.",
    ],
  },
  // ==========================================
  // INVOICE MANAGEMENT
  // ==========================================
  {
    id: "invoice-create",
    module: "invoice",
    title: "Cara Membuat Invoice",
    description: "Membuat Invoice berdasarkan Order yang sudah terdaftar.",
    permissions: ["read_order", "read_invoice", "create_invoice"],
    steps: [
      "Buka menu All Orders List.",
      "Cari Order yang akan dibuatkan Invoice.",
      "Buka halaman detail Order.",
      "Periksa ringkasan keuangan dan Remaining to Invoice.",
      "Klik tombol pembuatan Invoice pada bagian Financial Summary.",
      "Pilih metode penagihan Standard atau Partial Quantity.",
      "Pilih jenis tagihan dan masukkan nominal atau jumlah produk sesuai kebutuhan.",
      "Tambahkan catatan Invoice apabila diperlukan.",
      "Periksa kembali Current Amount Due dan estimasi sisa tagihan.",
      "Klik Buat Invoice.",
      "Buka Invoice yang berhasil dibuat melalui riwayat Invoice atau menu Invoices.",
    ],
    warnings: [
      "Membuat Invoice tidak otomatis mencatat pembayaran.",
      "Pastikan nominal tagihan tidak melebihi sisa tagihan Order.",
    ],
  },

  {
    id: "invoice-full-payment",
    module: "invoice",
    title: "Cara Membuat Invoice Full Payment",
    description: "Membuat satu Invoice untuk seluruh nilai tagihan Order.",
    permissions: ["read_order", "read_invoice", "create_invoice"],
    steps: [
      "Buka detail Order yang belum memiliki tagihan aktif.",
      "Buka dialog Generate Invoice.",
      "Pilih metode Standard.",
      "Pilih jenis tagihan Full Payment.",
      "Periksa nominal Invoice dan catatan.",
      "Klik Buat Invoice.",
    ],
    tips: [
      "Gunakan Full Payment apabila seluruh tagihan akan ditagihkan sekaligus.",
      "Status Invoice tidak otomatis menjadi PAID.",
    ],
  },

  {
    id: "invoice-dp",
    module: "invoice",
    title: "Cara Membuat Invoice Down Payment (DP)",
    description: "Membuat tagihan uang muka berdasarkan kesepakatan client.",
    permissions: ["read_order", "read_invoice", "create_invoice"],
    steps: [
      "Buka detail Order.",
      "Buka dialog Generate Invoice.",
      "Pilih metode Standard.",
      "Pilih Down Payment (DP).",
      "Tentukan perhitungan DP berdasarkan persentase atau nominal.",
      "Masukkan nilai DP sesuai kesepakatan.",
      "Periksa Current Amount Due dan sisa tagihan.",
      "Klik Buat Invoice.",
    ],
    warnings: [
      "Invoice DP merupakan tagihan uang muka, bukan bukti bahwa uang muka sudah diterima.",
    ],
  },

  {
    id: "invoice-installment",
    module: "invoice",
    title: "Cara Membuat Invoice Cicilan dan Pelunasan",
    description: "Membuat tagihan lanjutan untuk Order yang dibayar bertahap.",
    permissions: ["read_order", "read_invoice", "create_invoice"],
    steps: [
      "Buka detail Order.",
      "Periksa Invoice sebelumnya dan sisa tagihan.",
      "Buka dialog Generate Invoice.",
      "Pilih metode Standard.",
      "Pilih Cicilan Pertama atau Cicilan Berikutnya sesuai kondisi Order.",
      "Masukkan nominal cicilan.",
      "Untuk pelunasan sisa tagihan, pilih Balance Payment / Pelunasan apabila tersedia.",
      "Periksa ringkasan tagihan.",
      "Klik Buat Invoice.",
    ],
    warnings: [
      "Sisa yang belum ditagihkan berbeda dengan sisa pembayaran yang belum diterima.",
    ],
  },

  {
    id: "invoice-partial-quantity",
    module: "invoice",
    title: "Cara Membuat Invoice Partial Quantity",
    description:
      "Membuat tagihan berdasarkan jumlah produk tertentu dalam Order.",
    permissions: ["read_order", "read_invoice", "create_invoice"],
    steps: [
      "Buka detail Order.",
      "Buka dialog Generate Invoice.",
      "Pilih Partial Quantity.",
      "Pilih produk yang ingin ditagihkan.",
      "Masukkan jumlah produk sesuai kebutuhan penagihan.",
      "Pilih jenis tagihan yang tersedia.",
      "Periksa nominal dan kuantitas produk.",
      "Klik Buat Invoice.",
    ],
    warnings: [
      "Jangan menagihkan jumlah produk melebihi kuantitas yang tersedia.",
      "Ikuti metode penagihan yang sudah digunakan pada Invoice sebelumnya.",
    ],
  },

  {
    id: "invoice-payment",
    module: "invoice",
    title: "Cara Update Status Pembayaran Invoice",
    description: "Mencatat pembayaran Invoice yang telah diterima.",
    permissions: ["read_invoice", "create_invoice"],
    steps: [
      "Buka menu Invoices.",
      "Cari Invoice berdasarkan nomor Invoice atau Order.",
      "Buka Detail Invoice.",
      "Pastikan status Invoice adalah UNPAID atau OVERDUE.",
      "Pastikan dana benar-benar sudah diterima.",
      "Klik Mark as Paid.",
      "Isi tanggal pembayaran.",
      "Pilih metode pembayaran.",
      "Konfirmasi pembayaran.",
      "Pastikan status Invoice berubah menjadi PAID.",
    ],
    warnings: [
      "Jangan menandai Invoice sebagai PAID jika dana belum diterima.",
      "Periksa nominal dan bukti pembayaran sebelum melakukan konfirmasi.",
    ],
  },

  {
    id: "invoice-change-signer",
    module: "invoice",
    title: "Cara Mengganti Penandatangan Invoice",
    description:
      "Mengalihkan nama dan tanda tangan Invoice kepada Admin Sales lain.",
    superAdminOnly: true,
    steps: [
      "Login sebagai Super Admin.",
      "Buka menu Invoices.",
      "Cari dan buka Detail Invoice.",
      "Klik Ganti Penandatangan.",
      "Pilih Admin Sales atau Super Admin yang memiliki tanda tangan.",
      "Periksa preview nama dan tanda tangan baru.",
      "Isi alasan penggantian minimal 10 karakter.",
      "Klik Simpan Penandatangan.",
      "Periksa kembali tampilan Invoice.",
      "Cetak ulang PDF apabila diperlukan.",
    ],
    tips: [
      "Identitas pembuat Invoice tidak berubah.",
      "Nominal dan status pembayaran tidak ikut berubah.",
      "Penggantian tercatat dalam audit log.",
    ],
    warnings: [
      "Invoice berstatus CANCELLED tidak dapat diganti penandatangannya.",
      "Untuk Invoice yang sudah dikirim, pastikan perubahan disetujui dan client menerima dokumen revisi.",
    ],
  },

  {
    id: "invoice-delete",
    module: "invoice",
    title: "Cara Menghapus Invoice",
    description: "Menghapus Invoice yang tidak lagi diperlukan.",
    permissions: ["read_invoice", "delete_invoice"],
    steps: [
      "Buka menu Invoices.",
      "Cari Invoice yang ingin dihapus.",
      "Periksa nomor dan status Invoice.",
      "Klik tombol Hapus Invoice.",
      "Baca informasi pada dialog konfirmasi.",
      "Konfirmasi penghapusan.",
      "Pastikan Invoice tidak lagi muncul pada daftar.",
    ],
    warnings: [
      "Invoice berstatus PAID tidak dapat dihapus.",
      "Invoice yang memiliki riwayat refund tidak dapat dihapus.",
      "Penghapusan bersifat permanen.",
    ],
  },

  {
    id: "invoice-print",
    module: "invoice",
    title: "Cara Print atau Download PDF Invoice",
    description: "Mencetak Invoice atau menyimpannya dalam format PDF.",
    permissions: ["read_invoice"],
    steps: [
      "Buka menu Invoices.",
      "Pilih Invoice yang ingin dicetak.",
      "Buka Detail Invoice.",
      "Periksa identitas client, nominal, produk, dan tanda tangan.",
      "Klik Print / Save PDF.",
      "Pilih printer atau Save as PDF pada dialog browser.",
      "Simpan dokumen.",
    ],
    tips: ["Periksa kembali hasil PDF sebelum dikirim kepada client."],
  },

  // ==========================================
  // QUOTATION MANAGEMENT
  // ==========================================
  {
    id: "quotation-create",
    module: "quotation",
    title: "Cara Membuat Quotation",
    description: "Membuat penawaran harga produk atau layanan kepada client.",
    permissions: ["read_quotation", "create_quotation"],
    steps: [
      "Buka menu Quotations.",
      "Klik Buat Penawaran.",
      "Pilih client dan PIC jika diperlukan.",
      "Isi tanggal dan masa berlaku penawaran.",
      "Pilih mata uang dan isi payment terms.",
      "Tambahkan produk beserta jumlah dan harga.",
      "Atur price tiers apabila diperlukan.",
      "Tambahkan catatan penawaran.",
      "Super Admin dapat memilih penandatangan. Admin Sales menggunakan identitas sendiri.",
      "Periksa kembali seluruh informasi.",
      "Simpan Quotation.",
    ],
    warnings: [
      "Pastikan harga, jumlah produk, mata uang, dan syarat pembayaran sesuai kesepakatan.",
    ],
  },

  {
    id: "quotation-update",
    module: "quotation",
    title: "Cara Edit Quotation",
    description: "Memperbarui informasi penawaran yang sudah dibuat.",
    permissions: ["read_quotation", "update_quotation"],
    steps: [
      "Buka menu Quotations.",
      "Cari Quotation berdasarkan nomor atau client.",
      "Buka menu tindakan dan pilih Edit.",
      "Perbarui informasi yang diperlukan.",
      "Periksa kembali produk, harga, catatan, dan total.",
      "Simpan perubahan.",
      "Buka Detail Quotation untuk memeriksa hasil.",
    ],
    warnings: [
      "Penggantian penandatangan tidak dilakukan melalui form Edit.",
      "Jika penawaran sudah diterima client, koordinasikan revisi terlebih dahulu.",
    ],
  },

  {
    id: "quotation-change-signer",
    module: "quotation",
    title: "Cara Mengganti Penandatangan Quotation",
    description:
      "Mengganti penandatangan dokumen tanpa mengubah pembuat Quotation.",
    superAdminOnly: true,
    steps: [
      "Login sebagai Super Admin.",
      "Buka menu Quotations.",
      "Cari Quotation yang ingin diperbarui.",
      "Pilih Detail.",
      "Klik Ganti Penandatangan.",
      "Pilih Admin Sales yang sudah memiliki tanda tangan.",
      "Periksa preview tanda tangan.",
      "Masukkan alasan penggantian minimal 10 karakter.",
      "Klik Simpan Penandatangan.",
      "Buka Print PDF untuk memeriksa hasil.",
    ],
    tips: [
      "Nama pembuat dan penandatangan adalah dua informasi yang berbeda.",
      "Perubahan tercatat dalam audit log Quotation.",
    ],
    warnings: [
      "Quotation berstatus CANCELLED tidak dapat diganti penandatangannya.",
    ],
  },

  {
    id: "quotation-delete",
    module: "quotation",
    title: "Cara Menghapus Quotation",
    description: "Menghapus penawaran yang tidak lagi digunakan.",
    permissions: ["read_quotation", "delete_quotation"],
    steps: [
      "Buka menu Quotations.",
      "Cari Quotation yang ingin dihapus.",
      "Buka Detail Quotation.",
      "Klik Hapus.",
      "Baca dialog konfirmasi.",
      "Pastikan dokumen yang dipilih benar.",
      "Konfirmasi penghapusan.",
    ],
    warnings: [
      "Penghapusan bersifat permanen.",
      "Jangan menghapus penawaran yang sudah disepakati tanpa persetujuan pihak terkait.",
    ],
  },

  {
    id: "quotation-print",
    module: "quotation",
    title: "Cara Print PDF Quotation",
    description: "Mencetak penawaran untuk dikirimkan kepada client.",
    permissions: ["read_quotation"],
    steps: [
      "Buka menu Quotations.",
      "Pilih penawaran yang akan dicetak.",
      "Buka Detail Quotation.",
      "Klik Print PDF.",
      "Periksa isi penawaran dan tanda tangan.",
      "Cetak atau simpan dokumen melalui dialog print browser.",
    ],
  },

  // ==========================================
  // ACCOUNT & SIGNATURE
  // ==========================================
  {
    id: "signature-upload",
    module: "signature",
    title: "Cara Upload dan Mengganti Tanda Tangan",
    description: "Mengelola tanda tangan pribadi untuk Invoice dan Quotation.",
    roles: ["SUPER_ADMIN", "ADMIN_SALES"],
    steps: [
      "Login menggunakan akun masing-masing.",
      "Klik profil pengguna pada bagian bawah sidebar.",
      "Pilih Tanda Tangan Saya.",
      "Klik Pilih Gambar.",
      "Pilih file tanda tangan PNG, JPG, atau WebP.",
      "Periksa preview tanda tangan.",
      "Klik Simpan Tanda Tangan.",
      "Pastikan status tanda tangan berhasil tersimpan.",
    ],
    tips: [
      "Gunakan PNG transparan untuk hasil cetak yang lebih rapi.",
      "Ukuran file maksimal 2 MB.",
    ],
    warnings: [
      "Gunakan tanda tangan sendiri yang sah dan berwenang digunakan.",
      "Perubahan tanda tangan profil tidak otomatis mengubah snapshot dokumen lama.",
    ],
  },

  // ==========================================
  // USER MANAGEMENT
  // ==========================================
  {
    id: "user-create",
    module: "user",
    title: "Cara Membuat Akun Admin Baru",
    description:
      "Mendaftarkan administrator dan mengirim undangan aktivasi akun.",
    superAdminOnly: true,
    steps: [
      "Login sebagai Super Admin.",
      "Buka menu All Users.",
      "Buka halaman tambah user.",
      "Isi nama dan email pengguna.",
      "Pilih role sesuai tanggung jawab pengguna.",
      "Simpan akun.",
      "Pastikan undangan aktivasi berhasil dikirim.",
      "Minta pengguna membuka email aktivasi dan membuat password sendiri.",
    ],
    tips: [
      "Untuk Admin Sales, gunakan role ADMIN_SALES.",
      "Jika undangan gagal diterima, gunakan fitur Kirim Ulang Undangan.",
    ],
    warnings: [
      "Jangan memberikan role SUPER_ADMIN tanpa kebutuhan yang jelas.",
      "Jangan meminta password pribadi pengguna.",
    ],
  },

  {
    id: "user-update",
    module: "user",
    title: "Cara Memperbarui Data dan Role User",
    description: "Memperbarui informasi akun administrator.",
    superAdminOnly: true,
    steps: [
      "Buka menu All Users.",
      "Cari pengguna yang ingin diperbarui.",
      "Klik tombol Edit.",
      "Perbarui informasi atau role pengguna.",
      "Periksa kembali role yang dipilih.",
      "Simpan perubahan.",
      "Pastikan pengguna mendapatkan akses sesuai role barunya.",
    ],
    warnings: ["Mengubah role dapat mengubah hak akses pengguna."],
  },

  // ==========================================
  // ROLES & PERMISSIONS
  // ==========================================
  {
    id: "role-create",
    module: "role",
    title: "Cara Membuat Role Baru",
    description: "Menambahkan kategori hak akses sesuai kebutuhan perusahaan.",
    superAdminOnly: true,
    steps: [
      "Buka menu Roles & Permissions.",
      "Klik Add Role.",
      "Masukkan nama role.",
      "Isi deskripsi tanggung jawab role.",
      "Simpan role.",
      "Lanjutkan ke halaman pengaturan permissions.",
      "Pilih permissions yang diperlukan.",
      "Simpan pengaturan hak akses.",
    ],
    warnings: [
      "Role baru perlu diberikan permissions agar dapat mengakses fitur.",
      "Hindari memberikan seluruh permissions kepada role biasa.",
    ],
  },

  {
    id: "role-permissions",
    module: "role",
    title: "Cara Mengatur Permissions",
    description:
      "Menentukan fitur dan tindakan yang dapat dilakukan oleh suatu role.",
    superAdminOnly: true,
    steps: [
      "Buka menu Roles & Permissions.",
      "Pilih role yang akan diatur.",
      "Klik Manage Permissions.",
      "Cari modul yang ingin diberikan akses.",
      "Centang permissions sesuai kebutuhan pekerjaan.",
      "Periksa kembali permissions yang dipilih.",
      "Simpan perubahan.",
      "Uji akses menggunakan akun dengan role tersebut.",
    ],
    warnings: [
      "Berikan hanya permissions yang diperlukan untuk pekerjaan pengguna.",
      "Permission Delete harus diberikan secara selektif.",
    ],
  },

  // ==========================================
  // NEWSLETTER MANAGEMENT
  // ==========================================
  {
    id: "newsletter-overview",
    module: "newsletter",
    title: "Cara Membaca Newsletter Dashboard",
    description:
      "Memahami statistik subscriber dan kondisi audience email marketing.",

    permissions: ["read_newsletter_subscriber"],

    steps: [
      "Login ke Admin Portal menggunakan akun yang berwenang.",
      "Buka Marketing & Content pada sidebar.",
      "Buka group Marketing Campaigns.",
      "Pilih Newsletter Subscribers.",
      "Periksa kartu Total Subscribers, Subscribed, Pending, Unsubscribed, Bounced, dan Active Rate.",
      "Klik Refresh untuk mengambil data terbaru.",
      "Gunakan Subscriber Directory untuk melihat detail masing-masing subscriber.",
    ],

    tips: [
      "Total Subscribers mencakup seluruh status subscriber.",
      "Subscribed menunjukkan subscriber yang sudah aktif.",
      "Active Rate merupakan persentase subscriber aktif terhadap total subscriber.",
      "Statistik utama tidak berubah mengikuti filter tabel.",
    ],

    warnings: [
      "Jumlah subscriber bukan jumlah email yang sudah dikirim.",
      "Subscriber PENDING belum boleh menerima email campaign.",
    ],
  },

  {
    id: "newsletter-subscription-status",
    module: "newsletter",
    title: "Memahami Status Newsletter Subscriber",
    description:
      "Mengetahui perbedaan status subscription dan kelayakan menerima email marketing.",

    permissions: ["read_newsletter_subscriber"],

    steps: [
      "Buka Newsletter Subscribers.",
      "Periksa kolom Status pada Subscriber Directory.",
      "PENDING berarti email terdaftar tetapi belum dikonfirmasi.",
      "SUBSCRIBED berarti langganan telah dikonfirmasi dan aktif.",
      "UNSUBSCRIBED berarti pemilik email atau admin telah menghentikan langganan.",
      "BOUNCED berarti alamat email telah ditandai mengalami kegagalan pengiriman permanen.",
    ],

    tips: [
      "Hanya subscriber aktif dan terkonfirmasi yang boleh menjadi audience campaign.",
      "Status BOUNCED nantinya dikelola melalui integrasi email delivery provider.",
    ],

    warnings: [
      "Jangan mengaktifkan subscriber secara manual melalui database.",
      "Jangan mengirim promosi kepada subscriber PENDING, UNSUBSCRIBED, atau BOUNCED.",
    ],
  },

  {
    id: "newsletter-search-filter",
    module: "newsletter",
    title: "Cara Mencari dan Memfilter Subscriber",
    description:
      "Menemukan subscriber berdasarkan alamat email, status, dan bahasa.",

    permissions: ["read_newsletter_subscriber"],

    steps: [
      "Buka Newsletter Subscribers.",
      "Masukkan alamat email atau sebagian alamat email pada kolom Search by email.",
      "Klik Search.",
      "Pilih status pada filter All Statuses apabila diperlukan.",
      "Pilih bahasa pada filter All Languages.",
      "Gunakan pagination untuk berpindah halaman.",
      "Atur jumlah baris melalui pilihan rows per page.",
      "Klik Reset untuk menghapus pencarian dan filter.",
    ],

    tips: [
      "Pencarian tidak membedakan huruf besar dan kecil pada email yang telah dinormalisasi.",
      "Gunakan filter bahasa untuk mempersiapkan segmentasi audience Indonesia dan English.",
    ],
  },

  {
    id: "newsletter-subscriber-detail",
    module: "newsletter",
    title: "Cara Melihat Detail dan Persetujuan Subscriber",
    description:
      "Memeriksa informasi subscriber dan persetujuan komunikasi marketing.",

    permissions: ["read_newsletter_subscriber"],

    steps: [
      "Cari subscriber pada Subscriber Directory.",
      "Klik ikon mata pada kolom Actions.",
      "Periksa alamat email, status, bahasa, dan source.",
      "Periksa Registration Date dan Consent Date.",
      "Periksa Consent Version untuk mengetahui versi persetujuan yang tercatat.",
      "Periksa Subscribed At dan Unsubscribed At.",
      "Klik Close untuk kembali ke daftar subscriber.",
    ],

    warnings: [
      "Alamat email dan data persetujuan merupakan informasi pribadi.",
      "Gunakan informasi subscriber hanya untuk kebutuhan pekerjaan yang berwenang.",
      "Jangan membagikan data subscriber kepada pihak yang tidak berkepentingan.",
    ],
  },

  {
    id: "newsletter-confirmation",
    module: "newsletter",
    title: "Cara Kerja Konfirmasi Newsletter",
    description:
      "Memahami proses double opt-in dan membantu subscriber yang belum menerima email konfirmasi.",

    permissions: ["read_newsletter_subscriber"],

    steps: [
      "Customer membuka website Goenakan Indonesia.",
      "Customer memasukkan email pada section newsletter.",
      "Customer mencentang persetujuan komunikasi marketing.",
      "Customer klik Daftar atau Sign Up.",
      "Subscriber tercatat sebagai PENDING.",
      "Customer membuka email konfirmasi.",
      "Customer klik tautan konfirmasi pada email.",
      "Customer klik Konfirmasi Langganan pada halaman website.",
      "Admin klik Refresh pada Newsletter Subscribers.",
      "Pastikan status berubah menjadi SUBSCRIBED.",
    ],

    tips: [
      "Link konfirmasi berlaku selama 24 jam.",
      "Jika email belum diterima, minta customer memeriksa folder Spam atau Junk.",
      "Customer dapat mengirim ulang permintaan pendaftaran setelah 5 menit.",
      "Jika kendala berlanjut, hubungi tim IT untuk memeriksa pengiriman SMTP.",
    ],

    warnings: [
      "Admin tidak boleh meminta token konfirmasi milik customer.",
      "Admin tidak boleh mengaktifkan subscriber secara paksa.",
      "Response pendaftaran yang berhasil tidak menjamin email sudah diterima customer.",
    ],
  },

  {
    id: "newsletter-admin-unsubscribe",
    module: "newsletter",
    title: "Cara Melakukan Unsubscribe Subscriber",
    description:
      "Menghentikan langganan newsletter berdasarkan permintaan customer.",

    permissions: ["read_newsletter_subscriber", "update_newsletter_subscriber"],

    steps: [
      "Buka Newsletter Subscribers.",
      "Cari alamat email customer yang meminta unsubscribe.",
      "Pastikan alamat email yang dipilih benar.",
      "Klik ikon mata pada kolom Actions.",
      "Klik Unsubscribe.",
      "Baca informasi pada dialog konfirmasi.",
      "Klik Confirm Unsubscribe.",
      "Pastikan status berubah menjadi UNSUBSCRIBED.",
      "Periksa Unsubscribed At pada detail subscriber.",
    ],

    tips: [
      "Unsubscribe mempertahankan record subscriber dan informasi persetujuan yang tersedia.",
      "Customer dapat mendaftar kembali melalui website dan melakukan konfirmasi ulang.",
    ],

    warnings: [
      "Jangan melakukan unsubscribe tanpa alasan yang sah.",
      "Subscriber yang telah unsubscribe harus dikecualikan dari komunikasi marketing berikutnya.",
    ],
  },

  {
    id: "newsletter-export",
    module: "newsletter",
    title: "Cara Export Subscriber Aktif",
    description:
      "Mengunduh daftar subscriber yang telah mengonfirmasi langganan dalam format CSV.",

    permissions: ["read_newsletter_subscriber"],

    steps: [
      "Buka Newsletter Subscribers.",
      "Pastikan terdapat subscriber dengan status SUBSCRIBED.",
      "Pilih filter bahasa apabila ingin export audience tertentu.",
      "Klik Export Active.",
      "Simpan file CSV yang diunduh.",
      "Gunakan file tersebut hanya untuk kebutuhan marketing yang telah diotorisasi.",
    ],

    tips: [
      "Export hanya mencakup subscriber aktif dengan tanggal konfirmasi yang tersedia.",
      "Export mengikuti filter bahasa, bukan filter pencarian atau status tabel.",
      "Batas export adalah 10.000 subscriber per permintaan.",
    ],

    warnings: [
      "Jangan membagikan file CSV kepada pihak yang tidak berwenang.",
      "File export merupakan snapshot. Periksa status terbaru sebelum menggunakannya untuk pengiriman.",
      "Hapus salinan export yang sudah tidak diperlukan sesuai kebijakan perusahaan.",
    ],
  },

  {
    id: "newsletter-permission",
    module: "newsletter",
    title: "Cara Memberikan Hak Akses Newsletter",
    description: "Mengatur akses Newsletter Management kepada tim marketing.",

    superAdminOnly: true,

    steps: [
      "Login sebagai Super Admin.",
      "Buka Roles & Permissions.",
      "Pilih role yang bertanggung jawab atas newsletter.",
      "Buka Manage Permissions.",
      "Cari Newsletter Subscribers pada Marketing & Content.",
      "Berikan read_newsletter_subscriber untuk akses dashboard, detail, dan export.",
      "Berikan update_newsletter_subscriber jika role berwenang melakukan unsubscribe.",
      "Simpan permission.",
      "Uji akses menggunakan akun dengan role tersebut.",
    ],

    warnings: [
      "Berikan akses berdasarkan tanggung jawab masing-masing pengguna.",
      "Permission create dan delete belum digunakan oleh modul Newsletter saat ini.",
      "Jangan memberikan akses unsubscribe kepada pengguna yang hanya membutuhkan laporan.",
    ],
  },
  {
    id: "newsletter-template-create",
    module: "newsletter",
    title: "Cara Membuat Email Template",
    description: "Menyiapkan konten email reusable untuk campaign.",
    permissions: ["read_newsletter_template", "create_newsletter_template"],
    steps: [
      "Buka Marketing & Content → Marketing Campaigns → Email Templates.",
      "Klik New Template.",
      "Pilih bahasa, isi internal name, subject, preheader, dan isi email.",
      "Jika diperlukan, isi CTA label dan URL HTTPS.",
      "Periksa Live Email Preview.",
      "Klik Save Template.",
    ],
    warnings: [
      "Template hanya menyimpan konten, tidak mengirim email.",
      "Jangan memasukkan data pribadi customer ke template.",
    ],
  },
  {
    id: "newsletter-template-manage",
    module: "newsletter",
    title: "Cara Melihat, Mencari dan Memfilter Email Template",
    description: "Mencari template berdasarkan nama, subject, atau bahasa.",
    permissions: ["read_newsletter_template"],
    steps: [
      "Buka Email Templates.",
      "Gunakan Search dan filter bahasa.",
      "Klik ikon mata untuk melihat isi dan preview.",
      "Gunakan pagination untuk mencari template lainnya.",
    ],
  },
  {
    id: "newsletter-campaign-create",
    module: "newsletter",
    title: "Cara Membuat Draft Email Campaign",
    description: "Menyusun campaign sebelum pengiriman diaktifkan.",
    permissions: ["read_newsletter_campaign", "create_newsletter_campaign"],
    steps: [
      "Buka Email Campaigns.",
      "Klik New Campaign.",
      "Pilih bahasa dan periksa Estimated eligible recipients.",
      "Isi internal name, subject, preheader, isi email dan CTA opsional.",
      "Periksa Live Email Preview.",
      "Klik Save Draft.",
    ],
    warnings: [
      "Save Draft tidak mengirim email.",
      "Jumlah recipient adalah estimasi, bukan daftar pengiriman final.",
      "Buat campaign terpisah untuk Indonesia dan English.",
    ],
  },
  {
    id: "newsletter-campaign-template-copy",
    module: "newsletter",
    title: "Cara Menggunakan Template pada Campaign",
    description: "Menyalin template menjadi draft independen.",
    permissions: [
      "read_newsletter_campaign",
      "create_newsletter_campaign",
      "read_newsletter_template",
    ],
    steps: [
      "Buka Email Campaigns dan klik New Campaign.",
      "Pilih bahasa campaign.",
      "Klik Use a template.",
      "Pilih template yang sesuai. Konten akan menggantikan isian editor saat ini.",
      "Sesuaikan nama dan konten untuk campaign tersebut.",
      "Klik Save Draft.",
    ],
    tips: [
      "Mengubah atau menghapus template tidak mengubah campaign yang sudah disimpan.",
    ],
  },
  {
    id: "newsletter-campaign-view",
    module: "newsletter",
    title: "Cara Memeriksa Draft dan Audience",
    description: "Melihat preview dan estimasi subscriber aktif sesuai bahasa.",
    permissions: ["read_newsletter_campaign"],
    steps: [
      "Buka Email Campaigns.",
      "Cari campaign dan klik ikon mata.",
      "Periksa subject, preheader, konten dan CTA.",
      "Klik Refresh estimate untuk memperbarui jumlah recipient.",
    ],
    warnings: [
      "Preview adalah simulasi layout; gunakan Send Test Email untuk memeriksa tampilan email client aktual apabila berwenang.",
      "Subscriber PENDING, UNSUBSCRIBED dan BOUNCED tidak dihitung.",
    ],
  },
  {
    id: "newsletter-campaign-edit",
    module: "newsletter",
    title: "Cara Mengedit Draft Campaign",
    description: "Memperbarui konten campaign yang belum dikirim.",
    permissions: ["read_newsletter_campaign", "update_newsletter_campaign"],
    steps: [
      "Cari campaign DRAFT.",
      "Klik ikon pensil.",
      "Ubah konten yang diperlukan dan periksa preview.",
      "Klik Save Draft.",
    ],
    warnings: [
      "Jika record berubah di tab lain, muat ulang dan periksa perubahan sebelum menyimpan kembali.",
    ],
  },
  {
    id: "newsletter-campaign-delete",
    module: "newsletter",
    title: "Cara Menghapus Draft Campaign",
    description: "Menghapus campaign yang tidak lagi diperlukan.",
    permissions: ["read_newsletter_campaign", "delete_newsletter_campaign"],
    steps: [
      "Cari campaign DRAFT yang benar.",
      "Klik ikon tempat sampah.",
      "Periksa nama campaign.",
      "Klik Delete untuk konfirmasi.",
    ],
    warnings: [
      "Penghapusan draft bersifat permanen.",
      "Campaign yang bukan DRAFT tidak dapat dihapus melalui endpoint ini.",
    ],
  },
  {
    id: "newsletter-template-edit",
    module: "newsletter",
    title: "Cara Mengedit Email Template",
    description: "Memperbarui konten template reusable.",
    permissions: ["read_newsletter_template", "update_newsletter_template"],
    steps: [
      "Cari template di Email Templates.",
      "Klik ikon pensil.",
      "Perbarui konten dan periksa preview.",
      "Klik Save Template.",
    ],
  },
  {
    id: "newsletter-template-delete",
    module: "newsletter",
    title: "Cara Menghapus Email Template",
    description:
      "Menghapus template lama tanpa mengubah campaign yang sudah menyalin kontennya.",
    permissions: ["read_newsletter_template", "delete_newsletter_template"],
    steps: [
      "Cari template yang benar.",
      "Klik ikon tempat sampah.",
      "Konfirmasi Delete.",
    ],
    warnings: ["Penghapusan bersifat permanen."],
  },

  {
    id: "newsletter-delivery-test",
    module: "newsletter",
    title: "Cara Mengirim Test Email",
    description: "Memeriksa email aktual melalui akun admin yang diizinkan.",
    permissions: [
      "read_newsletter_campaign",
      "read_newsletter_delivery",
      "create_newsletter_delivery",
    ],
    steps: [
      "Simpan draft campaign terlebih dahulu.",
      "Klik ikon surat (Campaign delivery) pada Email Campaigns.",
      "Pastikan alamat email akun admin benar dan terdaftar pada allowlist testing.",
      "Klik Send Test Email.",
      "Periksa inbox dan folder spam, subject, tampilan mobile, isi dan CTA.",
    ],
    warnings: [
      "SMTP accepted bukan jaminan masuk inbox.",
      "Test email tidak mengubah subscription dan tidak mempunyai link unsubscribe aktif.",
    ],
  },
  {
    id: "newsletter-delivery-send",
    module: "newsletter",
    title: "Cara Mengirim Campaign",
    description: "Mengantrekan campaign untuk audience terkonfirmasi.",
    permissions: [
      "read_newsletter_campaign",
      "read_newsletter_delivery",
      "create_newsletter_delivery",
    ],
    steps: [
      "Simpan dan periksa draft.",
      "Kirim test email terlebih dahulu.",
      "Buka Campaign delivery dan periksa bahasa serta estimasi audience.",
      "Klik Send Now lalu baca dialog konfirmasi.",
      "Klik Confirm untuk mengantrekan pengiriman.",
      "Pantau status pada Campaign delivery.",
    ],
    warnings: [
      "Campaign tidak dapat diedit setelah masuk antrean.",
      "Audience diambil saat queue; hanya subscriber yang masih memenuhi syarat saat pengiriman diproses.",
      "Jangan mengirim ulang campaign hanya karena email belum terlihat di inbox.",
    ],
  },
  {
    id: "newsletter-delivery-schedule",
    module: "newsletter",
    title: "Cara Menjadwalkan Campaign",
    description: "Menentukan waktu mulai pengiriman campaign.",
    permissions: [
      "read_newsletter_campaign",
      "read_newsletter_delivery",
      "create_newsletter_delivery",
    ],
    steps: [
      "Buka Campaign delivery dari draft yang sudah disimpan.",
      "Pilih tanggal dan jam pada Schedule time sesuai timezone browser.",
      "Klik Schedule Campaign.",
      "Periksa waktu dalam WIB pada dialog konfirmasi.",
      "Klik Confirm.",
      "Pastikan status SCHEDULED dan jadwal sesuai.",
    ],
    warnings: [
      "Jadwal adalah waktu paling awal worker mulai memproses, bukan jaminan semua email terkirim pada menit tersebut.",
      "Subscriber baru setelah snapshot tidak ikut campaign ini.",
    ],
  },
  {
    id: "newsletter-delivery-monitor",
    module: "newsletter",
    title: "Cara Membaca Delivery Progress",
    description: "Memahami hasil pemrosesan recipient campaign.",
    permissions: ["read_newsletter_campaign", "read_newsletter_delivery"],
    steps: [
      "Klik Campaign delivery.",
      "Periksa total recipient dan progress.",
      "SMTP accepted berarti server menerima pesan.",
      "Failed berarti pengiriman gagal secara definitif atau tidak dapat diproses.",
      "Skipped berarti recipient dilewati, misalnya unsubscribe.",
      "Unknown berarti hasil tidak dapat dipastikan; hubungi tim IT sebelum mempertimbangkan pengiriman ulang.",
    ],
    warnings: [
      "Jangan menganggap SMTP accepted sebagai delivered, opened atau clicked.",
      "Jangan mengulang pengiriman UNKNOWN tanpa memeriksa provider.",
    ],
  },
  {
    id: "newsletter-delivery-cancel",
    module: "newsletter",
    title: "Cara Membatalkan Campaign",
    description: "Menghentikan pengiriman yang belum diproses.",
    permissions: [
      "read_newsletter_campaign",
      "read_newsletter_delivery",
      "update_newsletter_delivery",
    ],
    steps: [
      "Buka Campaign delivery dengan status SCHEDULED atau SENDING.",
      "Klik Cancel Campaign.",
      "Baca konsekuensi tindakan.",
      "Klik Confirm.",
      "Periksa status CANCELLED dan sisa recipient yang masih in flight.",
    ],
    warnings: [
      "Email yang sudah diterima SMTP atau sedang diproses tidak bisa ditarik kembali.",
      "Campaign yang dibatalkan tidak dapat diaktifkan ulang melalui menu ini.",
    ],
  },
  {
    id: "newsletter-delivery-permissions",
    module: "newsletter",
    title: "Cara Mengatur Hak Akses Pengiriman Email",
    description: "Memisahkan permission penyusunan konten dari pengiriman.",
    superAdminOnly: true,
    steps: [
      "Buka Roles & Permissions.",
      "Pilih role marketing.",
      "Berikan read_newsletter_campaign dan read_newsletter_delivery untuk monitoring.",
      "Berikan create_newsletter_delivery hanya kepada petugas yang berwenang menjadwalkan dan mengirim email.",
      "Berikan update_newsletter_delivery kepada petugas yang berwenang membatalkan campaign.",
      "Simpan dan uji akses.",
    ],
    warnings: [
      "Permission create delivery mengizinkan pengiriman aktual jika feature flag aktif.",
      "Delete delivery tidak digunakan.",
    ],
  },
  {
    id: "newsletter-analytics-overview",
    module: "newsletter",
    title: "Cara Menggunakan Newsletter Analytics",
    description: "Melihat performa campaign berdasarkan jadwal dan bahasa.",
    permissions: ["read_newsletter_campaign", "read_newsletter_delivery"],
    steps: ["Buka Email Campaigns.", "Pilih Analytics.", "Pilih tanggal Dari dan Sampai (maksimal 90 hari), serta bahasa jika diperlukan.", "Klik Tampilkan.", "Periksa kartu ringkasan, grafik dan tabel campaign.", "Untuk detail, kembali ke Campaigns dan klik ikon Campaign Delivery pada campaign."],
    tips: ["Rentang WIB memilih campaign berdasarkan jadwal, bukan waktu event. Angka merupakan total lifetime campaign yang terpilih."],
  },
  {
    id: "newsletter-analytics-metrics",
    module: "newsletter",
    title: "Memahami Metrik Newsletter Campaign",
    description: "Membedakan hasil SMTP dan engagement yang terdeteksi.",
    permissions: ["read_newsletter_campaign", "read_newsletter_delivery"],
    steps: ["Periksa SMTP Accepted, Failed, Unknown dan Skipped.", "Periksa Tracking coverage atau Tracked accepted.", "Baca Unique detected opens dan Unique detected CTA clicks.", "Open rate dan click rate dihitung terhadap SMTP-accepted recipient yang memiliki tracking.", "One-click unsubscribes hanya mencatat unsubscribe satu klik yang teratribusi."],
    warnings: ["SMTP Accepted bukan bukti email masuk inbox.", "N/A berarti data tidak tersedia; bukan nol.", "Privacy proxy dan security scanner dapat memengaruhi open dan click."],
  },
  {
    id: "newsletter-analytics-export",
    module: "newsletter",
    title: "Cara Export Laporan Newsletter",
    description: "Mengunduh laporan agregat campaign dalam format CSV.",
    permissions: ["read_newsletter_campaign", "read_newsletter_delivery"],
    steps: ["Buka Email Campaigns lalu Analytics.", "Pilih rentang tanggal dan bahasa, kemudian klik Tampilkan.", "Klik Export CSV setelah laporan berhasil dimuat.", "Untuk laporan satu campaign, buka Campaign Delivery dan klik Export CSV di bagian Campaign Analytics."],
    warnings: ["Laporan mengikuti filter saat terakhir dimuat, bukan filter yang belum diterapkan.", "Jangan membagikan laporan kepada pihak yang tidak berwenang."],
  },
  {
    id: "newsletter-analytics-privacy",
    module: "newsletter",
    title: "Memahami Privasi dan Keterbatasan Tracking",
    description: "Menafsirkan data engagement dan menjaga privasi subscriber.",
    permissions: ["read_newsletter_campaign", "read_newsletter_delivery"],
    steps: ["Pastikan tracking telah disetujui sesuai kebijakan perusahaan sebelum diaktifkan.", "Periksa tracking coverage ketika membandingkan campaign.", "Gunakan N/A untuk data provider yang belum tersedia.", "Laporkan anomali kepada tim IT."],
    warnings: ["Jangan menafsirkan open atau click sebagai aktivitas manusia yang pasti.", "Jangan membagikan token tracking atau unsubscribe.", "Gmail SMTP tidak menyediakan webhook delivery, bounce dan complaint pada integrasi saat ini.", "Jangan mengirim ulang recipient UNKNOWN secara otomatis."],
  },
];

// ==========================================
// ACCESS CONTROL
// ==========================================
export function getVisibleGuides(role: string, permissions: string[]) {
  if (!role || role === "CUSTOMER") {
    return [];
  }

  return USER_GUIDES.filter((guide) => {
    if (role === "SUPER_ADMIN") {
      return true;
    }

    if (guide.superAdminOnly) {
      return false;
    }

    if (guide.roles && !guide.roles.includes(role)) {
      return false;
    }

    if (guide.permissions?.length) {
      return guide.permissions.every((permission) =>
        permissions.includes(permission),
      );
    }

    return true;
  });
}

// ==========================================
// PAGE CONTEXT
// ==========================================
export function getGuideModuleByPath(pathname: string): GuideModule | null {
  const matches = (base: string) =>
    pathname === base || pathname.startsWith(`${base}/`);

  if (pathname === "/super-admin" || matches("/admin-sales/dashboard")) {
    return "sales";
  }

  if (matches("/admin-invoice/invoices")) {
    return "invoice";
  }

  if (matches("/super-admin/orders")) {
    return "invoice";
  }

  if (
    matches("/admin-invoice/quotations/notes") ||
    matches("/admin-invoice/quotations/follow-up")
  ) {
    return null;
  }

  if (matches("/admin-invoice/quotations")) {
    return "quotation";
  }

  if (matches("/account/signature")) {
    return "signature";
  }

  if (matches("/super-admin/users/roles")) {
    return "role";
  }

  if (matches("/super-admin/users")) {
    return "user";
  }
  if (
    matches("/super-admin/newsletter-subscribers") ||
    matches("/super-admin/email-campaigns") ||
    matches("/super-admin/email-templates")
  ) {
    return "newsletter";
  }

  return null;
}
