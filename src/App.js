import { Wallet, TrendingUp, TrendingDown, PlusCircle, Edit2, Trash2, X, DollarSign, Calendar, FileText, RefreshCw, Sparkles, Brain, CheckCircle, AlertCircle } from 'lucide-react';
import React, { useState, useEffect, useCallback } from 'react';

const API_URL = 'http://localhost/finance-tracker-api/api/transactions';
//                                                                      

const FinanceTracker = () => {
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState({ income: 0, expense: 0, balance: 0 });
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [mlLoading, setMlLoading] = useState(false);  // loading state khusus ML
  const [mlStatus, setMlStatus] = useState(null);     // { category, confidence } dari ML
  const [formData, setFormData] = useState({
    type: 'expense',
    amount: '',
    description: '',
    date: new Date().toISOString().split('T')[0]
  });

  // ── Fetch Stats ────────────────────────────────────────────────────────
  const fetchStats = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/stats.php`);
      const result = await response.json();
      if (result.success) setStats(result.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, []);

  // ── Fetch Transactions ─────────────────────────────────────────────────
  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/read.php?filter=${filter}`);
      const result = await response.json();
      if (result.success) setTransactions(result.data);
    } catch (error) {
      console.error('Error fetching transactions:', error);
      alert('Gagal memuat data. Pastikan backend sudah berjalan!');
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    fetchTransactions();
    fetchStats();
  }, [fetchTransactions, fetchStats]);

  // ── Preview ML (preview saat user ketik deskripsi) ────────────────────
  const previewML = useCallback(async (description, type) => {
    if (!description || description.trim().length < 3) {
      setMlStatus(null);
      return;
    }
    setMlLoading(true);
    try {
      const res = await fetch('http://localhost:3001/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: description.trim(), type })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setMlStatus({ category: data.category, confidence: data.confidence });
        }
      }
    } catch (_) {
      setMlStatus(null); // ML tidak tersedia — tidak perlu alert
    }
    setMlLoading(false);
  }, []);

  // Debounce preview ML 600ms
  useEffect(() => {
    const timer = setTimeout(() => {
      if (formData.description) {
        previewML(formData.description, formData.type);
      } else {
        setMlStatus(null);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [formData.description, formData.type, previewML]);

  // ── Submit (Create / Update) ───────────────────────────────────────────
  const handleSubmit = async () => {
    if (!formData.amount || !formData.description || !formData.date) {
      alert('Jumlah, deskripsi, dan tanggal harus diisi!');
      return;
    }

    setLoading(true);
    const url  = editingId ? `${API_URL}/update.php` : `${API_URL}/create.php`;
    const body = editingId ? { ...formData, id: editingId } : formData;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const result = await response.json();

      if (result.success) {
        const mlInfo = result.confidence > 0
          ? `\nKategori AI: ${result.category} (${Math.round(result.confidence * 100)}%)`
          : '';
        alert((editingId ? 'Transaksi berhasil diupdate!' : 'Transaksi berhasil ditambahkan!') + mlInfo);
        resetForm();
        fetchTransactions();
        fetchStats();
      } else {
        alert('Gagal menyimpan: ' + result.message);
      }
    } catch (error) {
      console.error('Error saving transaction:', error);
      alert('Terjadi kesalahan saat menyimpan data!');
    }
    setLoading(false);
  };

  // ── Delete ─────────────────────────────────────────────────────────────
  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus transaksi ini?')) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/delete.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const result = await response.json();
      if (result.success) {
        fetchTransactions();
        fetchStats();
      } else {
        alert('Gagal menghapus: ' + result.message);
      }
    } catch (error) {
      alert('Terjadi kesalahan saat menghapus data!');
    }
    setLoading(false);
  };

  // ── Edit ───────────────────────────────────────────────────────────────
  const handleEdit = (transaction) => {
    setFormData({
      type:        transaction.type,
      amount:      transaction.amount,
      description: transaction.description,
      date:        transaction.date
    });
    setEditingId(transaction.id);
    setMlStatus({ category: transaction.category, confidence: transaction.confidence });
    setShowModal(true);
  };

  // ── Reset form ─────────────────────────────────────────────────────────
  const resetForm = () => {
    setShowModal(false);
    setEditingId(null);
    setMlStatus(null);
    setFormData({
      type:        'expense',
      amount:      '',
      description: '',
      date:        new Date().toISOString().split('T')[0]
    });
  };

  // ── Formatters ─────────────────────────────────────────────────────────
  const formatCurrency = (amount) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);

  const formatDate = (dateString) =>
    new Date(dateString).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

  const getConfidenceMeta = (confidence) => {
    if (confidence >= 0.8) return { color: 'text-emerald-400 border-emerald-400/30 bg-emerald-400/10' };
    if (confidence >= 0.5) return { color: 'text-yellow-400 border-yellow-400/30 bg-yellow-400/10' };
    return { color: 'text-rose-400 border-rose-400/30 bg-rose-400/10' };
  };

  // ══════════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">

        {/* ── Header Card ─────────────────────────────────────────────── */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 shadow-2xl p-6 mb-6">
          <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-500 p-3 rounded-xl shadow-lg shadow-indigo-500/40">
                <Wallet className="text-white" size={28} />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white">Finance Tracker</h1>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Brain size={13} className="text-indigo-300" />
                  <span className="text-indigo-300 text-xs font-medium">AI Powered — Kategori otomatis</span>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => { fetchTransactions(); fetchStats(); }}
                className="bg-white/10 hover:bg-white/20 text-white px-4 py-3 rounded-xl flex items-center gap-2 transition-all border border-white/20"
                disabled={loading}
              >
                <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                Refresh
              </button>
              <button
                onClick={() => { resetForm(); setShowModal(true); }}
                className="bg-indigo-500 hover:bg-indigo-400 text-white px-6 py-3 rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50"
              >
                <PlusCircle size={20} />
                Tambah
              </button>
            </div>
          </div>

          {/* ── Stats Cards ───────────────────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl p-6 text-white shadow-lg shadow-emerald-500/20">
              <div className="flex items-center justify-between mb-2">
                <span className="text-emerald-100 text-sm font-medium">Pemasukan</span>
                <TrendingUp size={22} />
              </div>
              <p className="text-2xl font-bold">{formatCurrency(stats.income)}</p>
            </div>
            <div className="bg-gradient-to-br from-rose-500 to-rose-600 rounded-xl p-6 text-white shadow-lg shadow-rose-500/20">
              <div className="flex items-center justify-between mb-2">
                <span className="text-rose-100 text-sm font-medium">Pengeluaran</span>
                <TrendingDown size={22} />
              </div>
              <p className="text-2xl font-bold">{formatCurrency(stats.expense)}</p>
            </div>
            <div className="bg-gradient-to-br from-indigo-500 to-violet-600 rounded-xl p-6 text-white shadow-lg shadow-indigo-500/20">
              <div className="flex items-center justify-between mb-2">
                <span className="text-indigo-100 text-sm font-medium">Saldo</span>
                <DollarSign size={22} />
              </div>
              <p className="text-2xl font-bold">{formatCurrency(stats.balance)}</p>
            </div>
          </div>
        </div>

        {/* ── Transaction List ─────────────────────────────────────────── */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 shadow-2xl p-6">
          <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
            <h2 className="text-2xl font-bold text-white">Riwayat Transaksi</h2>
            <div className="flex gap-2">
              {['all','income','expense'].map(f => (
                <button key={f}
                  onClick={() => setFilter(f)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    filter === f
                      ? f === 'all'     ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/30'
                      : f === 'income'  ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                                        : 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                      : 'bg-white/10 text-white/70 hover:bg-white/20 border border-white/10'
                  }`}
                >
                  {f === 'all' ? 'Semua' : f === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="text-center py-16">
              <RefreshCw size={40} className="animate-spin text-indigo-400 mx-auto mb-4" />
              <p className="text-white/60">Memuat data...</p>
            </div>
          ) : transactions.length === 0 ? (
            <div className="text-center py-16">
              <div className="bg-white/10 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
                <FileText size={36} className="text-white/40" />
              </div>
              <p className="text-white/60 text-lg">Belum ada transaksi</p>
              <p className="text-white/40 text-sm mt-1">Klik tombol "Tambah" untuk memulai</p>
            </div>
          ) : (
            <div className="space-y-3">
              {transactions.map(transaction => {
                const confMeta = getConfidenceMeta(transaction.confidence || 0);
                return (
                  <div
                    key={transaction.id}
                    className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 hover:border-white/20 transition-all group"
                  >
                    <div className="flex items-center gap-4">
                      {/* Icon tipe */}
                      <div className={`p-3 rounded-xl ${transaction.type === 'income' ? 'bg-emerald-500/20' : 'bg-rose-500/20'}`}>
                        {transaction.type === 'income'
                          ? <TrendingUp className="text-emerald-400" size={22} />
                          : <TrendingDown className="text-rose-400" size={22} />
                        }
                      </div>

                      <div>
                        {/* Kategori + Tipe badge */}
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <h3 className="font-semibold text-white">{transaction.category}</h3>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${
                            transaction.type === 'income'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}>
                            {transaction.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                          </span>
                          {/* AI Confidence badge */}
                          {transaction.confidence > 0 && (
                            <span className={`text-xs px-2 py-0.5 rounded-full border flex items-center gap-1 ${confMeta.color}`}>
                              <Sparkles size={10} />
                              AI {Math.round(transaction.confidence * 100)}%
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-white/60">{transaction.description}</p>
                        <p className="text-xs text-white/40 mt-0.5">{formatDate(transaction.date)}</p>
                      </div>
                    </div>

                    {/* Jumlah + aksi */}
                    <div className="flex items-center gap-3">
                      <p className={`text-xl font-bold ${transaction.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {transaction.type === 'income' ? '+' : '-'}{formatCurrency(transaction.amount)}
                      </p>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleEdit(transaction)}
                          className="p-2 text-indigo-300 hover:bg-indigo-500/20 rounded-lg transition-all"
                          disabled={loading}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(transaction.id)}
                          className="p-2 text-rose-300 hover:bg-rose-500/20 rounded-lg transition-all"
                          disabled={loading}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ══ Modal Form ════════════════════════════════════════════════════ */}
      {showModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-white/20 rounded-2xl shadow-2xl max-w-md w-full p-6">

            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-white">
                  {editingId ? 'Edit Transaksi' : 'Tambah Transaksi'}
                </h2>
                <p className="text-white/50 text-xs mt-0.5 flex items-center gap-1">
                  <Brain size={11} /> Kategori dideteksi otomatis oleh AI
                </p>
              </div>
              <button onClick={resetForm} className="p-2 hover:bg-white/10 rounded-lg transition-all text-white/60 hover:text-white">
                <X size={22} />
              </button>
            </div>

            <div className="space-y-4">
              {/* Tipe Transaksi */}
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">Tipe Transaksi</label>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button"
                    onClick={() => setFormData({ ...formData, type: 'expense' })}
                    className={`p-3 rounded-xl border-2 transition-all text-sm font-medium ${
                      formData.type === 'expense'
                        ? 'border-rose-500 bg-rose-500/10 text-rose-300'
                        : 'border-white/10 text-white/50 hover:border-white/30'
                    }`}
                  >
                    <TrendingDown className="mx-auto mb-1" size={22} />
                    Pengeluaran
                  </button>
                  <button type="button"
                    onClick={() => setFormData({ ...formData, type: 'income' })}
                    className={`p-3 rounded-xl border-2 transition-all text-sm font-medium ${
                      formData.type === 'income'
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300'
                        : 'border-white/10 text-white/50 hover:border-white/30'
                    }`}
                  >
                    <TrendingUp className="mx-auto mb-1" size={22} />
                    Pemasukan
                  </button>
                </div>
              </div>

              {/* Deskripsi — diketik dulu, lalu AI prediksi */}
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  <div className="flex items-center gap-2">
                    <FileText size={14} />
                    Deskripsi Transaksi
                  </div>
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-xl text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                  placeholder="contoh: makan bakso, isi bensin, gaji bulanan..."
                />

                {/* AI Preview Box */}
                <div className={`mt-2 px-4 py-3 rounded-xl border flex items-center gap-3 transition-all ${
                  mlLoading
                    ? 'bg-indigo-500/10 border-indigo-500/30'
                    : mlStatus
                      ? mlStatus.confidence >= 0.5
                        ? 'bg-emerald-500/10 border-emerald-500/30'
                        : 'bg-yellow-500/10 border-yellow-500/30'
                      : 'bg-white/5 border-white/10'
                }`}>
                  {mlLoading ? (
                    <>
                      <Brain size={16} className="text-indigo-400 animate-pulse flex-shrink-0" />
                      <span className="text-indigo-300 text-sm">AI sedang mendeteksi kategori...</span>
                    </>
                  ) : mlStatus ? (
                    <>
                      {mlStatus.confidence >= 0.5
                        ? <CheckCircle size={16} className="text-emerald-400 flex-shrink-0" />
                        : <AlertCircle size={16} className="text-yellow-400 flex-shrink-0" />
                      }
                      <div>
                        <span className="text-white/80 text-sm">Kategori terdeteksi: </span>
                        <span className={`font-semibold text-sm ${mlStatus.confidence >= 0.5 ? 'text-emerald-300' : 'text-yellow-300'}`}>
                          {mlStatus.category}
                        </span>
                        <span className="text-white/40 text-xs ml-2">
                          ({Math.round(mlStatus.confidence * 100)}% yakin)
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} className="text-white/30 flex-shrink-0" />
                      <span className="text-white/30 text-sm">Ketik deskripsi untuk deteksi AI</span>
                    </>
                  )}
                </div>
              </div>

              {/* Jumlah */}
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  <div className="flex items-center gap-2">
                    <DollarSign size={14} />
                    Jumlah (IDR)
                  </div>
                </label>
                <input
                  type="number"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-xl text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                  placeholder="Masukkan jumlah"
                />
              </div>

              {/* Tanggal */}
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  <div className="flex items-center gap-2">
                    <Calendar size={14} />
                    Tanggal
                  </div>
                </label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                />
              </div>

              {/* Tombol aksi */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={resetForm}
                  className="flex-1 px-4 py-3 border border-white/20 text-white/70 hover:text-white rounded-xl hover:bg-white/5 transition-all"
                  disabled={loading}
                >
                  Batal
                </button>
                <button
                  onClick={handleSubmit}
                  className="flex-1 px-4 py-3 bg-indigo-500 hover:bg-indigo-400 text-white rounded-xl transition-all shadow-lg shadow-indigo-500/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  disabled={loading}
                >
                  {loading ? (
                    <><RefreshCw size={16} className="animate-spin" /> Menyimpan...</>
                  ) : (
                    <>{editingId ? 'Update' : 'Simpan'}</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FinanceTracker;