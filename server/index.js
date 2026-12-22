import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import { v2 as cloudinary } from 'cloudinary';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app=express(), PORT=process.env.PORT||10000, __dirname=path.dirname(fileURLToPath(import.meta.url));
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:'1mb'}));
app.use('/api/admin/login',rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:true,legacyHeaders:false}));
const pool=process.env.DATABASE_URL?new pg.Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_URL.includes('localhost')?false:{rejectUnauthorized:false}}):null;
const defaults=[
{id:'bigmac',name:'Біг Мак',category:'Бургери',description:'Два шматочки яловичини, сир, салат та фірмовий соус.',price:149,image:'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=900',},
{id:'cheeseburger',name:'Чізбургер',category:'Бургери',description:'Класичний бургер із сиром та ніжною булочкою.',price:79,image:'https://images.unsplash.com/photo-1553979459-d2229ba7433a?w=900'},
{id:'double-cheese',name:'Подвійний чизбургер',category:'Бургери',description:'Подвійна порція сиру та яловичини.',price:119,image:'https://images.unsplash.com/photo-1571091718767-18b5b1457 Add'.replace(' Add','')+'?w=900'},
{id:'nuggets',name:'Чікен МакНагетс',category:'Закуски',description:'Курячі нагетси із хрусткою скоринкою.',price:129,image:'https://images.unsplash.com/photo-1562967914-608f82629710?w=900'},
{id:'fries',name:'Картопля фрі',category:'Закуски',description:'Золотиста картопля з легкою сіллю.',price:69,image:'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=900'},
{id:'cola',name:'Кока-Кола',category:'Напої',description:'Холодний газований напій.',price:55,image:'https://images.unsplash.com/photo-1554866585-cd94860890b7?w=900'},
{id:'fanta',name:'Фанта',category:'Напої',description:'Апельсиновий газований напій.',price:55,image:'https://images.unsplash.com/photo-1624517452488-04869289c4ca?w=900'},
{id:'icecream',name:'Морозиво',category:'Десерти',description:'Ніжний прохолодний десерт.',price:59,image:'https://images.unsplash.com/photo-1501446529957-6226bd447c46?w=900'},
{id:'mcflurry',name:'МакФлурі',category:'Десерти',description:'Морозиво з хрусткими солодкими додатками.',price:89,image:'https://images.unsplash.com/photo-1497034825429-c343d7c6a68f?w=900'},
{id:'bigmenu',name:'МакМеню',category:'МакМеню',description:'Бургер, картопля та напій — довідковий приклад набору.',price:219,image:'https://images.unsplash.com/photo-1550547660-d9450f859349?w=900'}
];
const ready=async()=>{if(!pool)return;await pool.query(`CREATE TABLE IF NOT EXISTS site_products(id text primary key,name text not null,category text not null,description text not null,price numeric not null,image text not null);
CREATE TABLE IF NOT EXISTS director_photos(id text primary key,url text not null,public_id text not null,caption text default '',sort_order int default 0,is_main boolean default false,is_hero boolean default false,created_at timestamptz default now());
CREATE TABLE IF NOT EXISTS site_settings(key text primary key,value jsonb not null);`);
const n=await pool.query('SELECT count(*) FROM site_products');if(Number(n.rows[0].count)===0)for(const p of defaults)await pool.query('INSERT INTO site_products VALUES($1,$2,$3,$4,$5,$6)',[p.id,p.name,p.category,p.description,p.price,p.image]);};
const auth=(req,res,next)=>{try{const token=req.cookiesToken||req.headers.authorization?.replace('Bearer ','');if(!token)throw 0;jwt.verify(token,process.env.SESSION_SECRET);next();}catch{return res.status(401).json({error:'Потрібна авторизація'});}};
app.use((req,res,next)=>{const c=req.headers.cookie||'';req.cookiesToken=c.split(';').map(x=>x.trim()).find(x=>x.startsWith('admin_token='))?.slice(12);next();});
app.get('/api/health',async(_req,res)=>{try{if(pool)await pool.query('SELECT 1');res.json({ok:true,database:!!pool});}catch{res.status(503).json({ok:false});}});
app.get('/api/products',async(_req,res)=>{try{if(!pool)return res.json(defaults);const q=await pool.query('SELECT * FROM site_products ORDER BY category,name');res.json(q.rows);}catch{res.status(500).json({error:'Не вдалося завантажити меню'});}});
app.get('/api/gallery',async(_req,res)=>{try{if(!pool)return res.json([]);const q=await pool.query('SELECT id,url,caption,sort_order,is_main,is_hero FROM director_photos ORDER BY sort_order,created_at DESC');res.json(q.rows);}catch{res.status(500).json({error:'Помилка галереї'});}});
app.post('/api/admin/login',async(req,res)=>{if(!process.env.ADMIN_PASSWORD||!process.env.SESSION_SECRET)return res.status(503).json({error:'Адмінку не налаштовано'});const pass=String(req.body?.password||'');if(pass.length>256||!await bcrypt.compare(pass,await bcrypt.hash(process.env.ADMIN_PASSWORD,10)).catch(()=>pass===process.env.ADMIN_PASSWORD))return res.status(401).json({error:'Неправильний пароль'});const token=jwt.sign({role:'admin'},process.env.SESSION_SECRET,{expiresIn:'8h'});res.cookie('admin_token',token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',maxAge:8*60*60*1000,path:'/'});res.json({ok:true});});
app.post('/api/admin/logout',(_req,res)=>{res.clearCookie('admin_token',{httpOnly:true,sameSite:'strict',path:'/'});res.json({ok:true});});
app.get('/api/admin/check',auth,(_req,res)=>res.json({ok:true}));
app.use('/api/admin',auth);
app.put('/api/admin/products',async(req,res)=>{if(!pool)return res.status(503).json({error:'Потрібна PostgreSQL DATABASE_URL'});const p=req.body;if(!p?.id||!p.name||!p.category||!p.description||!Number.isFinite(Number(p.price))||!p.image)return res.status(400).json({error:'Заповніть усі поля товару'});await pool.query(`INSERT INTO site_products(id,name,category,description,price,image) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO UPDATE SET name=$2,category=$3,description=$4,price=$5,image=$6`,[p.id,p.name,p.category,p.description,Number(p.price),p.image]);res.json({ok:true});});
app.delete('/api/admin/products/:id',async(req,res)=>{if(!pool)return res.status(503).json({error:'Потрібна PostgreSQL'});await pool.query('DELETE FROM site_products WHERE id=$1',[req.params.id]);res.json({ok:true});});
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:8*1024*1024,files:12},fileFilter:(_r,f,cb)=>cb(null,/^image\/(jpeg|png|webp)$/.test(f.mimetype))});
const cloudReady=()=>{if(!process.env.CLOUDINARY_CLOUD_NAME||!process.env.CLOUDINARY_API_KEY||!process.env.CLOUDINARY_API_SECRET)throw new Error('Налаштуйте Cloudinary у змінних Render');cloudinary.config({cloud_name:process.env.CLOUDINARY_CLOUD_NAME,api_key:process.env.CLOUDINARY_API_KEY,api_secret:process.env.CLOUDINARY_API_SECRET});};
const uploadCloud=(buffer)=>new Promise((resolve,reject)=>cloudinary.uploader.upload_stream({folder:'mcdonalds-chernivtsi/director',resource_type:'image'},(e,r)=>e?reject(e):resolve(r)).end(buffer));
app.post('/api/admin/gallery',upload.array('photos',12),async(req,res)=>{try{if(!pool)return res.status(503).json({error:'Потрібна PostgreSQL'});if(!req.files?.length)return res.status(400).json({error:'Оберіть фото'});cloudReady();const caption=String(req.body.caption||'').slice(0,180);const out=[];for(const f of req.files){const r=await uploadCloud(f.buffer);const id=r.public_id.replace(/[^a-zA-Z0-9_-]/g,'_');const n=await pool.query('SELECT COALESCE(MAX(sort_order),0)+1 AS n FROM director_photos');await pool.query('INSERT INTO director_photos(id,url,public_id,caption,sort_order) VALUES($1,$2,$3,$4,$5)',[id,r.secure_url,r.public_id,caption,Number(n.rows[0].n)]);out.push({id,url:r.secure_url});}res.json({ok:true,photos:out});}catch(e){res.status(500).json({error:e.message||'Помилка завантаження'});}});
app.patch('/api/admin/gallery/:id',async(req,res)=>{if(!pool)return res.status(503).json({error:'Потрібна PostgreSQL'});const {caption,sort_order,is_main,is_hero}=req.body;await pool.query('UPDATE director_photos SET caption=COALESCE($2,caption),sort_order=COALESCE($3,sort_order),is_main=COALESCE($4,is_main),is_hero=COALESCE($5,is_hero) WHERE id=$1',[req.params.id,caption??null,sort_order??null,is_main??null,is_hero??null]);if(is_main)await pool.query('UPDATE director_photos SET is_main=false WHERE id<>$1',[req.params.id]);if(is_hero)await pool.query('UPDATE director_photos SET is_hero=false WHERE id<>$1',[req.params.id]);res.json({ok:true});});
app.delete('/api/admin/gallery/:id',async(req,res)=>{if(!pool)return res.status(503).json({error:'Потрібна PostgreSQL'});const q=await pool.query('DELETE FROM director_photos WHERE id=$1 RETURNING public_id',[req.params.id]);if(q.rows[0]){try{cloudReady();await cloudinary.uploader.destroy(q.rows[0].public_id);}catch{}}res.json({ok:true});});
app.use(express.static(path.join(__dirname,'../dist')));
app.get('*',(_req,res)=>res.sendFile(path.join(__dirname,'../dist/index.html')));
ready().then(()=>app.listen(PORT,()=>console.log('Server listening on '+PORT))).catch(e=>{console.error('Database initialization failed',e);process.exit(1);});
