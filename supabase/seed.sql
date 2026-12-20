-- Demo content for a fresh database (mirrors src/lib/seed.ts). Safe to run once after the migration.

insert into public.settings (id, name, tagline, address, address_note, city, phone, email, hours, hours_note, instagram, map_query, about, founded)
values (1, 'Малц & Хмел', 'Крафт бира, добри хора и още по-добри вечери.', 'ул. „7-ми Септември“ 37, Хале 14', 'Двора на ДАП', 'Силистра',
        '+359 87 857 3539', 'resonance.silistra@gmail.com', 'Пн–Нд 14:00–02:00', 'Работим всеки ден', 'malcihmel', 'ул. 7-ми Септември 37, 7500 Силистра',
        'Отворихме през 2019 с една идея: бар за хора, които обичат хубава бира. 40+ крана, 15 независими пивоварни от цяла България и екип, който с удоволствие ще ти намери следващата любима бира.', 2019)
on conflict (id) do nothing;

insert into public.breweries (slug, name, city, description, image_url, founded, sort) values
  ('rila-bryu', 'Рила Брю', 'Самоков', 'Планинска вода, много хмел и търпение. Рила Брю правят смели IPA-та и чисти лагери в подножието на Рила.', '/images/brewer.webp', 2016, 1),
  ('vitosha-staut', 'Витоша Стаут', 'София', 'Тъмни, плътни и кадифени бири. Стаутове и портъри с кафе, шоколад и малко дим – за дългите софийски вечери.', '/images/flight.webp', 2018, 2),
  ('sauar-ko', 'Сауър Ко.', 'Пловдив', 'Кисели, плодови и освежаващи. Сауър Ко. експериментират с диви дрожди, местни плодове и бъчви.', '/images/hops.webp', 2020, 3),
  ('trakiya-kraft', 'Тракия Крафт', 'Стара Загора', 'Класически стилове, изпипани до детайл. Пшенични, пилзнери и янтарни ейлове от тракийско жито.', '/images/interior.webp', 2015, 4)
on conflict (slug) do nothing;

insert into public.beers (slug, name, brewery_id, style, flavors, abv, ibu, price_eur, description, image_url, on_tap, featured, sort)
select v.slug, v.name, b.id, v.style, v.flavors, v.abv, v.ibu, v.price, v.descr, v.img, v.on_tap, v.featured, v.sort
from (values
  ('hmelna-burya', 'Хмелна буря', 'rila-bryu', 'IPA', array['цитрус','бор','горчиво'], 6.5, 45, 4.50, 'Западнобрежово IPA с грейпфрут, бор и сухо, хрупкаво горчиво.', '/images/pour.webp', true, true, 1),
  ('cheren-zvyar', 'Черен звяр', 'vitosha-staut', 'Стаут', array['кафе','шоколад','печено'], 7.2, 50, 5.20, 'Имперски стаут с еспресо, тъмен шоколад и кадифено тяло.', '/images/flight.webp', true, true, 2),
  ('kisel-limon', 'Кисел лимон', 'sauar-ko', 'Сауър', array['лимон','кисело','плодово'], 4.8, 10, 4.90, 'Гозе с лимонова кора и щипка морска сол. Освежава от първата глътка.', '/images/hops.webp', true, true, 3),
  ('zlaten-chas', 'Златен час', 'trakiya-kraft', 'Лагер', array['хлебно','медено','чисто'], 5.0, 22, 4.20, 'Хелес лагер – мек, малцов и опасно лесен за пиене.', '/images/friends.webp', true, true, 4),
  ('magla-neipa', 'Мъгла NEIPA', 'rila-bryu', 'IPA', array['манго','праскова','сочно'], 6.8, 35, 5.10, 'Мътно, сочно NEIPA с манго, праскова и меко тяло от овес.', '/images/bartender.webp', true, false, 5),
  ('noshtna-smyana', 'Нощна смяна', 'vitosha-staut', 'Портър', array['карамел','какао','печено'], 5.6, 30, 5.40, 'Балтийски портър с карамел, какао и лек дим.', '/images/interior.webp', true, false, 6),
  ('byalo-slantse', 'Бяло слънце', 'trakiya-kraft', 'Пшенична', array['банан','карамфил','плодово'], 5.2, 14, 4.40, 'Баварска пшенична с банан, карамфил и пухкава пяна.', '/images/pour.webp', true, false, 7),
  ('planinski-pilzner', 'Планински пилзнер', 'rila-bryu', 'Пилзнер', array['билково','горчиво','чисто'], 4.9, 38, 4.30, 'Чешки тип пилзнер със заатецки хмел и дълъг, чист финал.', '/images/flight.webp', true, false, 8),
  ('malinov-sauar', 'Малинов сауър', 'sauar-ko', 'Сауър', array['малина','кисело','плодово'], 5.5, 8, 5.60, 'Берлинер вайсе с много малини. Розово, кисело и игриво.', '/images/hops.webp', true, false, 9),
  ('kehlibar', 'Кехлибар', 'trakiya-kraft', 'Ейл', array['карамел','хлебно','медено'], 5.4, 28, 4.60, 'Янтарен ейл с карамелен малц и балансирана горчивина.', '/images/friends.webp', false, false, 10),
  ('tamna-gora', 'Тъмна гора', 'vitosha-staut', 'Стаут', array['шоколад','ванилия','сладко'], 6.0, 32, 5.30, 'Млечен стаут с ванилия и шоколад – десерт в чаша.', '/images/brewer.webp', false, false, 11),
  ('dvoen-hmel', 'Двоен хмел', 'rila-bryu', 'IPA', array['цитрус','тропическо','горчиво'], 8.2, 65, 5.90, 'Двойно IPA за смелите: тропически плодове, смола и сериозна горчивина.', '/images/bartender.webp', true, false, 12)
) as v(slug, name, brewery, style, flavors, abv, ibu, price, descr, img, on_tap, featured, sort)
join public.breweries b on b.slug = v.brewery
on conflict (slug) do nothing;

insert into public.events (slug, title, starts_at, description, image_url, price_note, capacity, seats_left) values
  ('live-rok-vecher', 'Live рок вечер', date_trunc('day', now()) + interval '1 day 18 hours 30 minutes', 'Местни банди, силен звук и студена бира. Ела рано – местата пред сцената свършват първи.', '/images/live.webp', 'Вход свободен', 80, 18),
  ('degustatsiya-s-pivovara', 'Дегустация с пивовара', date_trunc('day', now()) + interval '4 days 17 hours', 'Пивоварят на Рила Брю разказва за 5 бири – от хмела до чашата. Включени са дегустационни порции.', '/images/brewer.webp', '€15 с 5 бири', 24, 9),
  ('nova-bira-reliyz-parti', 'Нова бира: релийз парти', date_trunc('day', now()) + interval '6 days 16 hours', 'Първо наливане на новата сезонна бира на Сауър Ко. Първата халба е на специална цена.', '/images/pour.webp', 'Първа халба €2', null, null),
  ('koleden-pab-kuiz', 'Коледен пъб куиз', date_trunc('day', now()) + interval '9 days 18 hours', 'Шест рунда, много смях и награди за най-умните маси. Отбори до 5 човека.', '/images/friends.webp', 'Отбори до 5', 60, 25)
on conflict (slug) do nothing;

insert into public.keg_packages (name, volume_l, price_eur, deposit_eur, servings, description, includes, image_url, sort) values
  ('Парти кег', 20, 95, 50, 40, 'За рожден ден или вечер с приятели вкъщи.', array['Охладител с кран','CO₂ бутилка','Инструктаж за наливане'], '/images/pour.webp', 1),
  ('Голям кег', 30, 135, 50, 60, 'За фирмено парти, двор или вила.', array['Охладител с кран','CO₂ бутилка','Инструктаж за наливане','50 чаши'], '/images/flight.webp', 2),
  ('Фестивален кег', 50, 210, 80, 100, 'За сватби, събори и големи компании.', array['Охладител с два крана','CO₂ бутилка','Монтаж на място','100 чаши'], '/images/live.webp', 3);

insert into public.gallery_items (kind, url, poster_url, alt, category, sort) values
  ('photo', '/images/live.webp', null, 'Live рок вечер в бара', 'events', 1),
  ('photo', '/images/friends.webp', null, 'Приятели вдигат наздравица', 'bar', 2),
  ('photo', '/images/pour.webp', null, 'Наливане на златиста бира от кран', 'beers', 3),
  ('photo', '/images/bartender.webp', null, 'Усмихната барманка подава халба', 'bar', 4),
  ('photo', '/images/brewer.webp', null, 'Пивовар оглежда бира до ферментаторите', 'events', 5),
  ('photo', '/images/hops.webp', null, 'Хмел и малц', 'beers', 6),
  ('photo', '/images/interior.webp', null, 'Барът вечер', 'bar', 7),
  ('photo', '/images/flight.webp', null, 'Дегустационен сет от пет бири', 'beers', 8);
