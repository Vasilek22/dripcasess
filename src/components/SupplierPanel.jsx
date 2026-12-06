import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import Papa from 'papaparse' // <-- Библиотека для работы с CSV

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const CATS = ['Футболка', 'Худи', 'Куртка', 'Обувь', 'Штаны', 'Аксессуары']
const SHIP = ['Ожидает отправки', 'Собирается', 'Передан перевозчику', 'В пути', 'Прибыл в пункт выдачи', 'Ожидает получения', 'Доставлен', 'Неудачная доставка', 'Возврат отправителю']
const ORD = { new: 'Новый', accepted: 'Принят', ready: 'Подготовлен', shipped: 'В пути', delivered: 'Доставлен', rejected: 'Отклонён', cancelled: 'Отменён' }
const PST = { pending: 'На проверке', approved: 'Одобрен', rejected: 'Отклонён', hidden: 'Скрыт' }
const RET = { new: 'Новый', accepted: 'Принят', rejected: 'Отклонён', received: 'Получен', dispute: 'Спор' }
const MENU = [['dash', 'Главная панель'], ['products', 'Мои товары'], ['stock', 'Склад и остатки'], ['orders', 'Заказы'], ['ship', 'Доставки'], ['returns', 'Возвраты и споры'], ['money', 'Финансы и выплаты'], ['stats', 'Аналитика'], ['notes', 'Уведомления'], ['profile', 'Профиль поставщика'], ['help', 'Поддержка']]
const TABLES = ['products', 'orders', 'shipments', 'delivery_methods', 'returns', 'transactions', 'notifications', 'tickets']

const rub = n => Number(n || 0).toLocaleString('ru-RU') + ' ₽'
const day = d => new Date(d).toLocaleDateString('ru-RU')
const sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0)
const db = t => supabase.from('supplier_' + t)
const csv = (name, rows) => {
  if (!rows.length) return
  const k = Object.keys(rows[0]).filter(x => typeof rows[0][x] !== 'object')
  const body = [k.join(';'), ...rows.map(r => k.map(x => String(r[x] ?? '').replace(/;/g, ',')).join(';'))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + body], { type: 'text/csv' }))
  a.download = name + '.csv'; a.click()
}

// ================== КОМПОНЕНТ ФОРМЫ ==================
function Form({ title, fields, init, onSave, onClose, inline }) {
  const [v, setV] = useState(init || {})
  const [busy, setBusy] = useState(false)
  const set = (k, x) => setV(p => ({ ...p, [k]: x }))
  
  const body = (
    <div className="card" onClick={e => e.stopPropagation()}>
      {title && <h2>{title}</h2>}
      <div className="grid">
        {fields.map(f => (
          <label key={f.k} className={f.w ? 'full' : ''}>{f.l}
            {f.t === 'select' ? (
              <select value={v[f.k] ?? ''} onChange={e => set(f.k, e.target.value)}>
                <option value="">—</option>
                {f.o.map(o => <option key={o}>{o}</option>)}
              </select>
            ) : f.t === 'area' ? (
              <textarea rows={3} value={v[f.k] ?? ''} onChange={e => set(f.k, e.target.value)} />
            ) : f.t === 'file' ? (
              <input type="file" multiple accept="image/*" onChange={e => set(f.k, [...e.target.files])} />
            ) : (
              <input 
                type={f.t || 'text'} 
                value={v[f.k] ?? ''} 
                onChange={e => set(f.k, e.target.value)} 
                step={f.t === 'number' ? 'any' : undefined}
              />
            )}
          </label>
        ))}
      </div>
      <div className="row end">
        {onClose && <button className="btn ghost" onClick={onClose}>Отмена</button>}
        <button className="btn" disabled={busy} onClick={async () => { setBusy(true); await onSave(v); setBusy(false) }}>
          {busy ? 'Сохранение...' : 'Сохранить'}
        </button>
      </div>
    </div>
  )
  return inline ? body : <div className="modal" onClick={onClose}>{body}</div>
}

const Table = ({ cols, rows }) => rows.length ? (
  <div className="scroll"><table>
    <thead><tr>{cols.map((c, i) => <th key={i}>{c[0]}</th>)}</tr></thead>
    <tbody>{rows.map(r => <tr key={r.id || r.originalIds?.[0]}>{cols.map((c, i) => <td key={i}>{c[1](r)}</td>)}</tr>)}</tbody>
  </table></div>
) : <p className="muted">Пока пусто</p>

const Stat = ({ l, v, hot }) => <div className="card stat"><span className="muted">{l}</span><b className={hot ? 'glow' : ''}>{v}</b></div>
const Chip = ({ children, tone }) => <span className={'chip ' + (tone || '')}>{children}</span>

// ================== ОСНОВНОЙ КОМПОНЕНТ ==================
export default function SupplierPanel({ profile }) {
  const uid = profile?.id
  const [tab, setTab] = useState('dash')
  const [D, setD] = useState(null)
  const [modal, setModal] = useState(null)
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const r = await Promise.all(TABLES.map(t => {
      if (t === 'orders') return db(t).select('*').order('created_at', { ascending: false })
      return db(t).select('*').eq('supplier_id', uid).order('created_at', { ascending: false })
    }))
    const e = r.find(x => x.error)
    if (e) setErr(e.error.message)
    setD(Object.fromEntries(TABLES.map((t, i) => [t, r[i].data || []])))
  }, [uid])

  useEffect(() => { if (profile?.role === 'supplier') load() }, [profile, load])

  const rawOrders = D?.orders || []
  const groupedOrders = Object.values(rawOrders.reduce((acc, o) => {
    const key = `${o.recipient}_${o.phone}_${o.created_at}`
    if (!acc[key]) acc[key] = { ...o, id: key, originalIds: [], items: [], total: 0 }
    acc[key].items.push(o)
    acc[key].originalIds.push(o.id)
    acc[key].total += Number(o.price) * Number(o.qty)
    return acc
  }, {})).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

  if (profile?.role !== 'supplier') return <p className="deny">Доступ запрещён.</p>
  if (!D) return <p className="deny muted">Загрузка…</p>

  const upd = async (t, id, patch) => { 
    const { error } = await db(t).update(patch).eq('id', id); 
    if (error) alert('Ошибка обновления: ' + error.message);
    load() 
  }
  const del = async (t, id) => { if (window.confirm('Удалить?')) { const { error } = await db(t).delete().eq('id', id); if (error) alert(error.message); load() } }
  
  const ins = async (t, row) => { 
    const { error } = await db(t).insert({ supplier_id: uid, ...row }); 
    if (error) {
      alert('Ошибка базы данных: ' + error.message);
    } else {
      setModal(null); 
      load(); 
    }
  }
  const unread = D.notifications.filter(n => !n.read).length

  // --- ДЕЙСТВИЯ С ЗАКАЗАМИ ---
  const acceptGroup = async (g) => { 
    const { error } = await db('orders').update({ status: 'accepted' }).in('id', g.originalIds)
    if (error) alert('Ошибка БД: ' + error.message)
    load() 
  }
  const readyGroup = async (g) => { 
    const { error } = await db('orders').update({ status: 'ready' }).in('id', g.originalIds)
    if (error) alert('Ошибка БД: ' + error.message)
    load() 
  }
  const rejectGroup = async (g, status) => {
    const reason = window.prompt('Укажите причину отклонения / отмены:')
    if (reason !== null) {
      const { error } = await db('orders').update({ status, reason }).in('id', g.originalIds)
      if (error) alert('Ошибка БД: ' + error.message)
      load()
    }
  }
  const deliverGroup = async (g) => { 
    const { error: err1 } = await db('orders').update({ status: 'delivered' }).in('id', g.originalIds)
    if (err1) alert('Ошибка заказов: ' + err1.message)
    const { error: err2 } = await db('shipments').update({ status: 'Доставлен' }).in('order_id', g.originalIds)
    if (err2) alert('Ошибка доставки: ' + err2.message)
    load() 
  }
  
  const shipFields = [{ k: 'carrier', l: 'Служба доставки', t: 'select', o: D.delivery_methods.map(m => m.name) }, { k: 'tracking', l: 'Трек-номер' }, { k: 'ship_date', l: 'Дата отправки', t: 'date' }]
  const shipGroup = (g) => setModal({
    title: 'Передать в доставку', 
    fields: shipFields, 
    init: { ship_date: new Date().toISOString().slice(0, 10) },
    onSave: async v => {
      const shipments = g.originalIds.map(id => ({ supplier_id: uid, user_id: g.user_id, order_id: id, ...v, status: 'Передан перевозчику' }))
      const { error: err1 } = await db('shipments').insert(shipments)
      if (err1) { alert('Ошибка доставки: ' + err1.message); return }
      
      const { error: err2 } = await db('orders').update({ status: 'shipped', tracking: v.tracking }).in('id', g.originalIds)
      if (err2) { alert('Ошибка заказов: ' + err2.message); return }

      setModal(null)
      load()
    },
  })

  // --- ПОЛЯ ТОВАРА И СОХРАНЕНИЕ ---
  const productFields = [
    { k: 'name', l: 'Название *', w: 1 },
    { k: 'category', l: 'Категория', t: 'select', o: CATS },
    { k: 'price', l: 'Цена (₽) *', t: 'number' },
    { k: 'files', l: 'Фото товара', t: 'file', w: 1 },
    { k: 'description', l: 'Описание', t: 'area', w: 1 },
    ...SIZES.map(s => ({ k: 's_' + s, l: 'Кол-во ' + s, t: 'number' })),
  ]
  
  const saveProduct = async v => {
    try {
      // 1. Загрузка фото
      const images = [...(v.images || [])]
      if (v.files && v.files.length > 0) {
        for (const f of v.files) {
          const path = `${uid}/${Date.now()}_${f.name.replace(/[^\w.]/g, '_')}`
          const { error: uploadErr } = await supabase.storage.from('product-images').upload(path, f, { upsert: true })
          
          if (uploadErr) {
            alert('Ошибка загрузки фото: ' + uploadErr.message)
            return
          }
          const { data: publicUrlData } = supabase.storage.from('product-images').getPublicUrl(path)
          images.push(publicUrlData.publicUrl)
        }
      }

      // 2. Размеры
      const sizes = {}
      SIZES.forEach(s => { 
        if (v['s_' + s] !== '' && v['s_' + s] != null) sizes[s] = +v['s_' + s] 
      })
      
      // 3. Артикул
      const sku = v.id ? v.sku : `ART-${Math.floor(100000 + Math.random() * 900000)}`

      // 4. Объект для БД
      const row = {
        name: v.name?.trim(),
        category: v.category,
        price: +v.price || 0,
        retail_price: +v.price || 0,
        images: images,
        sizes: sizes,
        description: v.description,
        condition: 'Новый',
        sku: sku
      }
      
      // 5. Сохранение
      if (v.id) {
        // Обновление
        const { error } = await db('products').update(row).eq('id', v.id)
        if (error) throw error
        alert('Товар обновлен!')
      } else {
        // Создание
        const { error } = await db('products').insert({ 
          ...row, 
          supplier_id: uid, 
          status: 'pending' 
        })
        if (error) throw error
        alert('Товар отправлен на проверку!')
      }

      setModal(null)
      load()
    } catch (error) {
      console.error(error)
      alert('Ошибка сохранения: ' + error.message)
    }
  }

  const editProduct = p => setModal({ 
    title: 'Редактировать товар', 
    fields: productFields, 
    onSave: saveProduct, 
    init: { ...p, images: p.images, ...Object.fromEntries(SIZES.map(s => ['s_' + s, p.sizes?.[s]])) } 
  })
  
  const prods = D.products.filter(p => (p.name + p.sku).toLowerCase().includes(q.toLowerCase()))
  const total = p => sum(Object.values(p.sizes || {}), x => x)
  const reserved = id => sum(D.orders.filter(o => o.product_id === id && ['new', 'accepted', 'ready'].includes(o.status)), o => o.qty)

  // --- CSV ИМПОРТ И ЭКСПОРТ ---
  const downloadTemplate = () => {
    const headers = 'name;category;price;sizes_XS;sizes_S;sizes_M;sizes_L;sizes_XL;sizes_XXL;description;image_url';
    const sample = 'Футболка Drip;Футболка;2990;0;5;10;10;5;0;Крутая футболка;https://example.com/photo.jpg';
    const csvContent = '\uFEFF' + headers + '\n' + sample;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'template_products.csv';
    link.click();
  };

  const handleCsvImport = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      delimiter: ';',
      complete: async (results) => {
        const rows = results.data;
        if (!rows.length) return alert('Файл пуст или неверный формат.');

        const first = rows[0];
        if (!first.name || !first.price) {
          return alert('Ошибка: в файле нет колонок "name" или "price". Скачайте шаблон.');
        }

        const confirmImport = window.confirm(`Найдено ${rows.length} строк. Начать импорт?`);
        if (!confirmImport) return;

        const payload = rows.map(r => {
          const sizes = {};
          SIZES.forEach(s => {
            const val = parseInt(r[`sizes_${s}`]);
            if (!isNaN(val) && val > 0) sizes[s] = val;
          });

          const sku = `ART-${Math.floor(100000 + Math.random() * 900000)}`;

          return {
            supplier_id: uid,
            name: r.name?.trim(),
            category: r.category || 'Другое',
            price: Number(r.price) || 0,
            retail_price: Number(r.price) || 0,
            sizes: sizes,
            description: r.description || '',
            images: r.image_url ? [r.image_url] : [],
            sku: sku,
            condition: 'Новый',
            status: 'pending'
          };
        }).filter(p => p.name && p.price > 0);

        if (!payload.length) return alert('Нет валидных строк для импорта (проверьте name и price).');

        const { error } = await db('products').insert(payload);

        if (error) {
          console.error(error);
          alert('Ошибка импорта: ' + error.message);
        } else {
          alert(`Успешно импортировано ${payload.length} товаров!`);
          load();
        }
        
        event.target.value = '';
      },
      error: (error) => {
        alert('Ошибка чтения файла: ' + error.message);
      }
    });
  };

  // --- МЕТРИКИ ---
  const sold = groupedOrders.filter(o => o.status === 'delivered' || o.status === 'shipped')
  const sales = sum(sold, o => o.total)
  const net = s => sum(D.transactions.filter(t => t.type === 'sale' && t.status === s), t => t.amount - t.commission)
  const cnt = groupedOrders.length || 1
  const top = Object.entries(sold.reduce((a, o) => {
    o.items.forEach(item => { a[item.product_name] = (a[item.product_name] || 0) + item.qty })
    return a
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const byCat = Object.entries(sold.reduce((a, o) => {
    o.items.forEach(item => { const cat = item.category || 'Другое'; a[cat] = (a[cat] || 0) + item.price * item.qty })
    return a
  }, {}))
  const maxCat = Math.max(1, ...byCat.map(c => c[1]))
  const orderOf = id => D.orders.find(o => o.id === id)

  const views = {
    dash: <>
      <div className="stats">
        <Stat l="Добавлено товаров" v={D.products.length} /><Stat l="Активные товары" v={D.products.filter(p => p.status === 'approved').length} />
        <Stat l="Продано (шт.)" v={sum(sold, o => o.items.reduce((s, i) => s + i.qty, 0))} /><Stat l="Новые заказы" v={groupedOrders.filter(o => o.status === 'new').length} hot />
        <Stat l="В обработке" v={groupedOrders.filter(o => o.status === 'accepted').length} /><Stat l="Ждут отправки" v={groupedOrders.filter(o => o.status === 'ready').length} />
        <Stat l="В пути" v={groupedOrders.filter(o => o.status === 'shipped').length} /><Stat l="Сумма продаж" v={rub(sales)} hot />
      </div>
      <div className="card"><h2>Последние события</h2>{D.notifications.slice(0, 5).map(n => <p key={n.id} className="note">{n.text}<span className="muted">{day(n.created_at)}</span></p>)}{!D.notifications.length && <p className="muted">Событий пока нет</p>}</div>
    </>,

    products: <div className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <input className="search" placeholder="Поиск по названию, артикулу" value={q} onChange={e => setQ(e.target.value)} />
        
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button className="btn ghost" onClick={downloadTemplate} title="Скачать пустой шаблон для заполнения">
            📥 Шаблон CSV
          </button>

          <label className="btn" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
            📤 Импорт CSV
            <input 
              type="file" 
              accept=".csv" 
              onChange={handleCsvImport} 
              style={{ display: 'none' }} 
            />
          </label>

          <button className="btn" onClick={() => setModal({ title: 'Новый товар', fields: productFields, onSave: saveProduct, init: {} })}>
            + Добавить вручную
          </button>
        </div>
      </div>

      <Table rows={prods} cols={[
        ['Фото', p => p.images?.[0] ? <img className="thumb" src={p.images[0]} alt="" /> : '—'], 
        ['Товар', p => <>{p.name}<br /><span className="muted">Арт: {p.sku}</span></>],
        ['Цена', p => rub(p.price)], 
        ['Остаток', total],
        ['Статус', p => <Chip tone={p.status}>{PST[p.status]}</Chip>],
        ['', p => <div className="row">
          <button className="btn sm ghost" onClick={() => editProduct(p)}>Изменить</button>
          <button className="btn sm ghost" onClick={() => upd('products', p.id, { status: p.status === 'hidden' ? 'pending' : 'hidden' })}>{p.status === 'hidden' ? 'Показать' : 'Скрыть'}</button>
          <button className="btn sm danger" onClick={() => del('products', p.id)}>Удалить</button></div>],
      ]} />
      <p className="muted">При импорте CSV: первая строка — заголовки. Фото нужно указывать ссылками (URL). Новые товары проверяет администрация.</p>
    </div>,

    stock: <div className="card"><Table rows={D.products} cols={[
      ['Товар', p => p.name], ...SIZES.map(s => [s, p => <input className="qty" type="number" min="0" key={p.id + s + p.sizes?.[s]} defaultValue={p.sizes?.[s] ?? 0}
        onBlur={e => {
          const newVal = +e.target.value
          if (newVal !== (p.sizes?.[s] ?? 0)) {
            const newSizes = { ...(p.sizes || {}), [s]: newVal }
            upd('products', p.id, { sizes: newSizes })
          }
        }} />]),
      ['Всего', p => <Chip tone={total(p) <= 5 ? 'rejected' : 'approved'}>{total(p)}{total(p) <= 5 ? ' · мало' : ''}</Chip>], ['В резерве', p => reserved(p.id)],
    ]} /><p className="muted">Изменение количества сохраняется при выходе из поля.</p></div>,

    orders: <div className="card"><Table rows={groupedOrders} cols={[
      ['№ / дата', g => <>{g.originalIds[0].slice(0, 8)}...<br /><span className="muted">{day(g.created_at)}</span></>],
      ['Товары', g => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {g.items.map(item => (
            <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {item.product_image && <img className="thumb" src={item.product_image} alt="" style={{ width: 32, height: 32, objectFit: 'contain' }} />}
              <span>{item.product_name} <span className="muted">× {item.qty}</span></span>
            </div>
          ))}
        </div>
      )],
      ['Доставка', g => <>{g.recipient}<br /><span className="muted">{g.address}<br /><b>{g.phone}</b></span></>],
      ['Стоимость', g => rub(g.total)],
      ['Статус', g => <Chip tone={g.status}>{ORD[g.status]}</Chip>],
      ['', g => <div className="row">
        {g.status === 'new' && <><button className="btn sm" onClick={() => acceptGroup(g)}>Принять</button><button className="btn sm ghost" onClick={() => rejectGroup(g, 'rejected')}>Отклонить</button></>}
        {g.status === 'accepted' && <><button className="btn sm" onClick={() => readyGroup(g)}>Собрано</button><button className="btn sm ghost" onClick={() => rejectGroup(g, 'cancelled')}>Отменить</button></>}
        {g.status === 'ready' && <button className="btn sm" onClick={() => shipGroup(g)}>Отправить</button>}
        {g.status === 'shipped' && <button className="btn sm" style={{ background: '#10b981' }} onClick={() => deliverGroup(g)}>Доставлен</button>}
      </div>],
    ]} /></div>,

    ship: <>
      <div className="card"><h2>Отправления</h2><Table rows={D.shipments} cols={[
        ['Заказ', s => s.order_id?.slice(0, 8)], ['Служба', s => s.carrier], ['Трек-номер', s => s.tracking || '—'], ['Дата', s => s.ship_date ? day(s.ship_date) : '—'],
        ['Статус', s => <select value={s.status} onChange={e => upd('shipments', s.id, { status: e.target.value })}>{SHIP.map(x => <option key={x}>{x}</option>)}</select>],
      ]} /></div>
      <div className="card"><div className="row"><h2>Способы доставки</h2>
        <button className="btn" onClick={() => setModal({
          title: 'Новый способ доставки', onSave: v => ins('delivery_methods', { ...v, price: +v.price || 0, free_from: +v.free_from || null }), init: {},
          fields: [{ k: 'name', l: 'Название службы' }, { k: 'type', l: 'Тип', t: 'select', o: ['Курьер', 'Пункт выдачи', 'Почта'] }, { k: 'regions', l: 'Доступные регионы' }, { k: 'price', l: 'Стоимость', t: 'number' }, { k: 'days', l: 'Сроки доставки' }, { k: 'free_from', l: 'Бесплатно от суммы', t: 'number' }, { k: 'instruction', l: 'Инструкция по отправке', t: 'area', w: 1 }],
        })}>+ Добавить</button></div>
        <Table rows={D.delivery_methods} cols={[['Служба', m => m.name], ['Тип', m => m.type], ['Регионы', m => m.regions], ['Цена', m => rub(m.price)], ['Сроки', m => m.days], ['Бесплатно от', m => m.free_from ? rub(m.free_from) : '—'], ['', m => <button className="btn sm danger" onClick={() => del('delivery_methods', m.id)}>Удалить</button>]]} /></div>
    </>,

    returns: <div className="card"><Table rows={D.returns} cols={[
      ['Заказ', r => orderOf(r.order_id)?.product_name || r.order_id?.slice(0, 8)], ['Причина', r => r.reason], ['Фото', r => r.photo_url ? <a href={r.photo_url} target="_blank" rel="noreferrer">Открыть</a> : '—'],
      ['Статус', r => <Chip tone={r.status}>{RET[r.status]}</Chip>],
      ['', r => <div className="row">
        {r.status === 'new' && <><button className="btn sm" onClick={() => upd('returns', r.id, { status: 'accepted' })}>Принять</button><button className="btn sm ghost" onClick={() => upd('returns', r.id, { status: 'rejected' })}>Отклонить</button></>}
        {r.status === 'accepted' && <button className="btn sm" onClick={() => upd('returns', r.id, { status: 'received' })}>Подтвердить получение</button>}
        {['new', 'rejected'].includes(r.status) && <button className="btn sm danger" onClick={() => upd('returns', r.id, { status: 'dispute' })}>Открыть спор</button>}</div>],
    ]} /></div>,

    money: <>
      <div className="stats"><Stat l="Общая сумма продаж" v={rub(sales)} hot /><Stat l="Доступный баланс" v={rub(net('available'))} /><Stat l="Ожидаемые выплаты" v={rub(net('pending'))} />
        <Stat l="Выплачено" v={rub(sum(D.transactions.filter(t => t.type === 'payout' && t.status === 'paid'), t => t.amount))} /><Stat l="Комиссия платформы" v={rub(sum(D.transactions, t => t.commission))} /></div>
      <div className="card"><div className="row"><h2>История начислений и выплат</h2><button className="btn ghost" onClick={() => csv('finance', D.transactions)}>Выгрузить отчёт</button></div>
        <Table rows={D.transactions} cols={[['Дата', t => day(t.created_at)], ['Тип', t => t.type === 'sale' ? 'Начисление' : 'Выплата'], ['Сумма', t => rub(t.amount)], ['Комиссия', t => rub(t.commission)], ['Статус', t => <Chip tone={t.status}>{{ pending: 'Ожидает', available: 'Доступно', paid: 'Выплачено' }[t.status]}</Chip>]]} /></div>
    </>,

    stats: <>
      <div className="stats"><Stat l="Заказов" v={groupedOrders.length} /><Stat l="Средний чек" v={rub(sold.length ? sales / groupedOrders.length : 0)} />
        <Stat l="Процент отмен" v={Math.round(100 * groupedOrders.filter(o => ['cancelled', 'rejected'].includes(o.status)).length / cnt) + '%'} /><Stat l="Процент возвратов" v={Math.round(100 * D.returns.length / cnt) + '%'} /></div>
      <div className="card"><h2>Продажи по категориям</h2>{byCat.map(([c, v]) => <div key={c} className="bar"><span>{c}</span><i style={{ width: (100 * v / maxCat) + '%' }} /><b>{rub(v)}</b></div>)}{!byCat.length && <p className="muted">Данных пока нет</p>}</div>
      <div className="card"><div className="row"><h2>Популярные товары</h2><button className="btn ghost" onClick={() => csv('orders', D.orders)}>Выгрузить заказы</button></div>
        {top.map(([n, c]) => <p key={n} className="note">{n}<b>{c} шт.</b></p>)}{!top.length && <p className="muted">Данных пока нет</p>}</div>
    </>,

    notes: <div className="card"><div className="row"><h2>Уведомления</h2>{unread > 0 && <button className="btn ghost" onClick={async () => { await db('notifications').update({ read: true }).eq('supplier_id', uid); load() }}>Прочитать все</button>}</div>
      {D.notifications.map(n => <p key={n.id} className={'note ' + (n.read ? '' : 'unread')} onClick={() => !n.read && upd('notifications', n.id, { read: true })}>{n.text}<span className="muted">{day(n.created_at)}</span></p>)}
      {!D.notifications.length && <p className="muted">Уведомлений нет</p>}</div>,

    profile: <>
      <p><Chip tone={profile.verification_status === 'approved' ? 'approved' : 'pending'}>Проверка: {profile.verification_status === 'approved' ? 'пройдена' : 'на рассмотрении'}</Chip></p>
      <Form inline init={profile} onSave={async v => { const { error } = await supabase.from('profiles').update({ shop_name: v.shop_name, shop_description: v.shop_description, contact_name: v.contact_name, phone: v.phone, warehouse_address: v.warehouse_address, legal_info: v.legal_info }).eq('id', uid); alert(error ? error.message : 'Профиль сохранён') }}
        fields={[{ k: 'shop_name', l: 'Название магазина' }, { k: 'contact_name', l: 'Контактное лицо' }, { k: 'phone', l: 'Телефон', t: 'tel' }, { k: 'warehouse_address', l: 'Адрес склада' }, { k: 'shop_description', l: 'Описание магазина', t: 'area', w: 1 }, { k: 'legal_info', l: 'Юридические и платёжные данные', t: 'area', w: 1 }]} />
    </>,

    help: <>
      <Form inline title="Новое обращение" init={{}} onSave={async v => { await ins('tickets', v) }}
        fields={[{ k: 'topic', l: 'Тема', t: 'select', o: ['Жалоба на заказ', 'Вопрос по выплатам', 'Проблема с доставкой', 'Другое'] }, { k: 'subject', l: 'Заголовок' }, { k: 'message', l: 'Сообщение', t: 'area', w: 1 }]} />
      <div className="card"><h2>История обращений</h2><Table rows={D.tickets} cols={[['Дата', t => day(t.created_at)], ['Тема', t => t.topic], ['Заголовок', t => t.subject], ['Статус', t => <Chip tone={t.status === 'open' ? 'pending' : 'approved'}>{t.status === 'open' ? 'Открыто' : 'Закрыто'}</Chip>]]} /></div>
    </>,
  }

  return (
    <div className="dc">
      <style>{CSS}</style>
      <aside>
        <div className="logo">👕 Drip<b>Cases</b><small>SUPPLIER</small></div>
        {MENU.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}{k === 'notes' && unread > 0 && <em>{unread}</em>}</button>)}
      </aside>
      <main>
        <header>
          <span className="pill">🔥 Роль: Поставщик</span>
          <h1>{MENU.find(m => m[0] === tab)[1]}</h1>
          {tab === 'dash' && <p className="lead">Заказы, склад и выплаты — всё для отправки дропов <span>DripCases</span>.</p>}
        </header>
        {err && <p className="err">Ошибка загрузки: {err}.</p>}
        {views[tab]}
      </main>
      {modal && <Form {...modal} onClose={() => setModal(null)} />}
    </div>
  )
}

// ================== СТИЛИ ==================
const CSS = `
.dc{--bg:#0a0612;--card:rgba(255,255,255,.04);--line:rgba(139,92,246,.22);--p:#8b5cf6;--p2:#a855f7;--mut:#a1a1aa;display:flex;min-height:100vh;background:radial-gradient(ellipse at 85% 0,rgba(124,58,237,.28),transparent 55%),var(--bg);color:#fff;font-family:Inter,system-ui,sans-serif}
.dc *{box-sizing:border-box}
.dc aside{width:250px;flex:none;padding:24px 14px;border-right:1px solid var(--line);position:sticky;top:0;height:100vh;overflow:auto;display:flex;flex-direction:column;gap:4px}
.dc .logo{font-size:24px;font-weight:800;padding:0 10px 18px}.dc .logo b{color:var(--p2)}.dc .logo small{display:block;font-size:11px;letter-spacing:.2em;color:var(--mut);font-weight:600}
.dc aside button{background:none;border:0;color:var(--mut);text-align:left;padding:11px 14px;border-radius:12px;font:600 14px inherit;cursor:pointer;display:flex;justify-content:space-between}
.dc aside button:hover{color:#fff;background:var(--card)}
.dc aside button.on{color:#fff;background:linear-gradient(135deg,rgba(139,92,246,.45),rgba(168,85,247,.2));box-shadow:0 0 22px rgba(139,92,246,.3)}
.dc aside em{background:var(--p);border-radius:99px;font-style:normal;font-size:11px;padding:1px 8px}
.dc main{flex:1;min-width:0;padding:32px;display:flex;flex-direction:column;gap:20px}
.dc h1{margin:10px 0 0;font-size:40px;font-weight:800;letter-spacing:-.02em;background:linear-gradient(90deg,#fff,#c4b5fd 70%);-webkit-background-clip:text;color:transparent;width:fit-content}
.dc h2{margin:0 0 14px;font-size:19px}
.dc .lead{color:var(--mut);margin:8px 0 0}.dc .lead span{color:var(--p2);font-weight:700}
.dc .pill{display:inline-block;background:rgba(139,92,246,.18);border:1px solid var(--line);padding:6px 14px;border-radius:99px;font-size:13px;font-weight:600}
.dc .card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:22px;backdrop-filter:blur(8px)}
.dc .stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px}
.dc .stat{display:flex;flex-direction:column;gap:8px;padding:18px}.dc .stat b{font-size:28px}.dc .glow{color:#c4b5fd;text-shadow:0 0 18px rgba(168,85,247,.7)}
.dc .muted{color:var(--mut);font-size:13px}
.dc .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.dc .row.end{justify-content:flex-end;margin:16px 0 0}.dc .row h2{margin:0;flex:1}
.dc .btn{background:linear-gradient(135deg,var(--p),var(--p2));color:#fff;border:0;border-radius:99px;padding:11px 22px;font:700 14px inherit;cursor:pointer;box-shadow:0 6px 20px rgba(139,92,246,.4)}
.dc .btn:disabled{opacity:.5}.dc .btn.sm{padding:7px 14px;font-size:12px;box-shadow:none}
.dc .btn.ghost{background:transparent;border:1px solid var(--p);box-shadow:none}.dc .btn.danger{background:rgba(239,68,68,.15);color:#fca5a5;box-shadow:none}
.dc input,.dc select,.dc textarea{width:100%;background:rgba(255,255,255,.06);border:1px solid var(--line);border-radius:10px;color:#fff;padding:10px 12px;font:14px inherit;margin-top:6px}
.dc select option{background:#150d26}.dc .search{flex:1;min-width:200px;margin:0}.dc .qty{width:64px;padding:6px 8px;margin:0}
.dc .scroll{overflow-x:auto}.dc table{width:100%;border-collapse:collapse;font-size:14px}
.dc th{text-align:left;color:var(--mut);font-weight:600;font-size:12px;padding:10px;border-bottom:1px solid var(--line)}
.dc td{padding:12px 10px;border-bottom:1px solid rgba(255,255,255,.05);vertical-align:middle}.dc td select{margin:0;min-width:150px}
.dc .thumb{width:44px;height:44px;border-radius:10px;object-fit:cover;background:#1a1030}
.dc .chip{padding:4px 12px;border-radius:99px;font-size:12px;font-weight:700;background:rgba(139,92,246,.2);color:#c4b5fd;white-space:nowrap}
.dc .chip.approved,.dc .chip.received,.dc .chip.available,.dc .chip.accepted,.dc .chip.shipped,.dc .chip.paid,.dc .chip.delivered{background:rgba(34,197,94,.15);color:#86efac}
.dc .chip.rejected,.dc .chip.cancelled,.dc .chip.dispute{background:rgba(239,68,68,.15);color:#fca5a5}
.dc .chip.pending,.dc .chip.new,.dc .chip.hidden{background:rgba(250,204,21,.13);color:#fde047}
.dc .modal{position:fixed;inset:0;background:rgba(5,2,12,.8);display:flex;align-items:center;justify-content:center;padding:20px;z-index:50}
.dc .modal .card{width:min(720px,100%);max-height:90vh;overflow:auto;background:#130b24}
.dc .grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.dc .grid label{font-size:13px;color:var(--mut)}.dc .full{grid-column:1/-1}
.dc .note{display:flex;justify-content:space-between;gap:12px;padding:12px;border-radius:12px;margin:0 0 6px;background:rgba(255,255,255,.03)}.dc .unread{border-left:3px solid var(--p2);cursor:pointer}
.dc .bar{display:grid;grid-template-columns:120px 1fr 110px;gap:12px;align-items:center;margin-bottom:10px}.dc .bar i{height:12px;border-radius:99px;background:linear-gradient(90deg,var(--p),var(--p2));box-shadow:0 0 14px rgba(168,85,247,.6)}.dc .bar b{text-align:right}
.dc .err{background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.4);padding:12px 16px;border-radius:12px;margin:0}
.deny{text-align:center;margin-top:50px;color:#f87171}
@media(max-width:820px){.dc{flex-direction:column}.dc aside{width:100%;height:auto;position:static;flex-direction:row;overflow-x:auto;padding:12px}.dc aside button{white-space:nowrap}.dc .logo{display:none}.dc main{padding:18px}.dc h1{font-size:30px}.dc .grid{grid-template-columns:1fr}}
`