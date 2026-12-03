// Public pages in the "bulletin des prix" design: the price list is the hero.
// Styles: public/css/bulletin.css (loaded alone on these pages by marketplace/react.blade.php).
import React, { useEffect, useState } from 'react';

const config = window.marketplaceConfig;
const route = config.routes;
// Intl uses a narrow no-break space (U+202F) that the display face lacks: use a regular one.
const numberFormat = new Intl.NumberFormat('fr-FR');
const number = { format: (value) => numberFormat.format(value).replace(/\u202f/g, '\u00a0') };
const longDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

// The public pages are back to their original design (marketplace.jsx, LegacyPublic); only AuthPage is used here.
export const PUBLIC_PAGES = [];

function Icon({ name }) {
    return <span aria-hidden="true" className="bl-icon bl-mask" style={{ '--icon-url': `url('/icons/${name}.svg')` }} />;
}

function productImage(name = '', imageUrl = '') {
    if (imageUrl) return imageUrl;
    const product = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (product.includes('tomat')) return '/images/products/tomate.jpg';
    if (product.includes('oignon')) return '/images/products/oignon.jpg';
    if (product.includes('piment')) return '/images/products/piment.jpg';
    if (product.includes('gombo')) return '/images/products/gombo.jpg';
    if (product.includes('aubergine')) return '/images/products/aubergine-locale.jpg';
    return '/images/products/legume-feuille.jpg';
}

function Avatar({ user }) {
    const [failed, setFailed] = useState(false);
    return <span className="bl-avatar">{user.avatarUrl && !failed ? <img src={user.avatarUrl} alt="" onError={() => setFailed(true)} /> : user.name.slice(0, 1).toLocaleUpperCase('fr-FR')}</span>;
}

/** "en baisse de 6 %" — written out, never colour alone. */
function Change({ value }) {
    if (value === null || value === undefined) return <span className="bl-change is-new">Premier relevé</span>;
    if (Math.abs(value) < 1) return <span className="bl-change is-flat">Stable</span>;
    const up = value > 0;
    return <span className={`bl-change ${up ? 'is-up' : 'is-down'}`}><span aria-hidden="true">{up ? '↑ ' : '↓ '}</span>{up ? 'En hausse' : 'En baisse'} de {number.format(Math.abs(value))} %</span>;
}

function Price({ value, unit }) {
    return <span className="bl-price">{number.format(value)} F<small>CFA par {String(unit || '').toLocaleLowerCase('fr-FR')}</small></span>;
}

function DemoNotice() {
    return config.props.demoMode ? <p className="bl-demo"><span><strong>Données de démonstration.</strong> Ces prix sont simulés pour présenter la plateforme ; ils ne viennent pas d’une collecte sur le terrain.</span></p> : null;
}

function Flash({ message, error = false }) {
    const [open, setOpen] = useState(true);
    if (!open || !message) return null;
    return <div className={`bl-flash${error ? ' is-error' : ''}`} role={error ? 'alert' : 'status'}><span>{message}</span><button type="button" aria-label="Fermer le message" onClick={() => setOpen(false)}>×</button></div>;
}

function Empty({ title, text, children }) {
    return <div className="bl-empty"><h2>{title}</h2><p>{text}</p>{children}</div>;
}

function Pagination({ currentPage, lastPage }) {
    if (!lastPage || lastPage < 2) return null;
    const pageUrl = (page) => { const target = new URL(window.location.href); target.searchParams.set('page', page); return `${target.pathname}?${target.searchParams.toString()}`; };
    return <nav className="bl-pagination" aria-label="Pages de résultats">
        <a className="bl-button is-quiet" href={currentPage > 1 ? pageUrl(currentPage - 1) : undefined} aria-disabled={currentPage <= 1}>Page précédente</a>
        <span>Page {currentPage} sur {lastPage}</span>
        <a className="bl-button is-quiet" href={currentPage < lastPage ? pageUrl(currentPage + 1) : undefined} aria-disabled={currentPage >= lastPage}>Page suivante</a>
    </nav>;
}

/** The bulletin table: product, market, price, change (and date on the full price list). */
function Bulletin({ rows, caption, withDate = false, grouped = false }) {
    // Grouped (home): sorted by product, the product shown once per group like a printed bulletin.
    const list = grouped ? [...rows].sort((a, b) => (a.product?.name || '').localeCompare(b.product?.name || '', 'fr') || (a.market?.name || '').localeCompare(b.market?.name || '', 'fr')) : rows;
    return <table className={`bl-bulletin${grouped ? ' is-grouped' : ''}`}>
        {caption && <caption>{caption}</caption>}
        <thead><tr><th scope="col">Produit</th><th scope="col">Marché</th><th scope="col" className="is-num">Prix relevé</th><th scope="col" className="is-num">Depuis le relevé précédent</th>{withDate && <th scope="col">Date</th>}</tr></thead>
        <tbody>{list.map((row, index) => {
            const repeat = grouped && index > 0 && list[index - 1].product?.id === row.product?.id;
            return <tr key={row.id} className={repeat ? 'is-repeat' : undefined}>
            <td data-col="product">{repeat
                ? <a className="bl-repeat-link" href={`${route.priceDetailPrefix}/${row.id}`}><span className="bl-sr-only">{row.product?.name}</span></a>
                : <span className="bl-product"><img src={productImage(row.product?.name, row.product?.image_url)} alt="" width="44" height="44" loading="lazy" /><a href={`${route.priceDetailPrefix}/${row.id}`}>{row.product?.name}</a></span>}</td>
            <td data-col="place" className="bl-place">{row.market?.name}{row.market?.commune && <small>{row.market.commune}</small>}</td>
            <td data-col="price" className="is-num"><Price value={row.price_xof} unit={row.unit_snapshot} /></td>
            <td data-col="change" className="is-num"><Change value={row.change_percent} /></td>
            {withDate && <td data-col="date">{row.observed_at}</td>}
        </tr>;
        })}</tbody>
    </table>;
}

function Header() {
    const user = config.user;
    const [menuOpen, setMenuOpen] = useState(false);
    const [theme, setTheme] = useState(() => { try { return localStorage.getItem('market-theme') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } });
    useEffect(() => { document.body.dataset.theme = theme; try { localStorage.setItem('market-theme', theme); } catch { /* private mode */ } }, [theme]);
    useEffect(() => {
        const close = (event) => { if (event.key === 'Escape' || (event.type === 'click' && !event.target.closest('.bl-account'))) setMenuOpen(false); };
        document.addEventListener('click', close); document.addEventListener('keydown', close);
        return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', close); };
    }, []);
    const links = [['prices', 'Prix', route.prices], ['markets', 'Marchés', route.markets], ['products', 'Produits', route.products], ['about', 'À propos', route.about], ['mobileApp', 'Application mobile', route.mobileApp]];
    return <header className="bl-header"><div className="bl-wrap bl-header-row">
        <a className="bl-brand" href={route.home}><img src="/images/logo.png" alt="" width="44" height="44" /><span className="bl-brand-name" translate="no">Marchés maraîchers<small>Prix des légumes au Bénin</small></span></a>
        <nav className="bl-nav" aria-label="Navigation principale">{links.map(([key, label, href]) => <a key={key} href={href} aria-current={config.page === key || (key === 'prices' && config.page === 'detail') ? 'page' : undefined}>{label}</a>)}</nav>
        <div className="bl-header-tools">
            <button className="bl-icon-button" type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
            <div className="bl-account">
                {user ? <button className="bl-account-button" type="button" aria-expanded={menuOpen} aria-haspopup="true" onClick={() => setMenuOpen(!menuOpen)}><Avatar user={user} /><span className="bl-account-label">Mon compte</span></button>
                    : <a className="bl-account-button is-guest" href={route.login}><span className="bl-account-label">Se connecter</span></a>}
                {user && menuOpen && <div className="bl-menu">
                    <p>Connecté en tant que <strong>{user.name}</strong></p>
                    {user.isAdmin ? <a href={route.admin}>Espace équipe</a> : <a href={route.buyerDashboard}>Mon espace</a>}
                    {user.isCollector && !user.isAdmin && <a href={route.collectorDashboard}>Espace collecte</a>}
                    {!user.isAdmin && <a href={route.requests}>Mes demandes</a>}
                    <a href={route.profile}>Paramètres du compte</a>
                    <form method="POST" action={route.logout}><input type="hidden" name="_token" value={config.csrf} /><button type="submit">Se déconnecter</button></form>
                </div>}
            </div>
        </div>
    </div></header>;
}

function Footer() {
    return <footer className="bl-footer"><div className="bl-wrap">
        <div className="bl-footer-row">
            <div><a className="bl-brand" href={route.home}><img src="/images/logo.png" alt="" width="44" height="44" /><span className="bl-brand-name" translate="no">Marchés maraîchers<small>Prix des légumes au Bénin</small></span></a><p>Les prix sont relevés sur les marchés par l’équipe de collecte et publiés après vérification.</p></div>
            <div><h2>Consulter</h2><nav aria-label="Consulter"><a href={route.prices}>Prix relevés</a><a href={route.markets}>Marchés suivis</a><a href={route.products}>Produits suivis</a></nav></div>
            <div><h2>La plateforme</h2><nav aria-label="La plateforme"><a href={route.about}>À propos</a><a href={route.mobileApp}>Application mobile</a><a href={route.privacy}>Confidentialité</a>{!config.user && <a href={route.register}>Créer un compte acheteur</a>}</nav></div>
        </div>
        <div className="bl-footer-bottom">© {new Date().getFullYear()} Marchés maraîchers du Bénin</div>
    </div></footer>;
}

function HomePage({ data }) {
    const rows = data.observations || [];
    const date = data.lastObservedAt ? longDate.format(new Date(data.lastObservedAt)) : null;
    return <>
        <div className="bl-page-head">
            <h1>Prix des légumes sur les marchés du Bénin</h1>
            <p className="bl-lead">{date ? <>Derniers prix relevés le <mark>{date}</mark>, sur {data.marketCount} marché{data.marketCount > 1 ? 's' : ''}. Chaque prix est vérifié par l’équipe avant publication.</> : 'Les premiers prix seront publiés après la première collecte sur les marchés.'}</p>
        </div>
        <DemoNotice />
        {rows.length ? <Bulletin rows={rows} grouped /> :<Empty title="Aucun prix publié pour l’instant" text="Les prix apparaîtront ici dès qu’une première collecte aura été vérifiée." />}
        <div className="bl-actions"><a className="bl-button" href={route.prices}>Voir tous les prix</a><a className="bl-button is-quiet" href={`${route.prices}#alerte`}>Recevoir une alerte de prix</a></div>

        <section className="bl-section" aria-labelledby="steps-title">
            <h2 id="steps-title">Acheter auprès d’un producteur</h2>
            <p className="bl-section-intro">Vous êtes grossiste, commerçant ou transformateur ? La plateforme vous met en relation avec les producteurs, sans intermédiaire.</p>
            <ol className="bl-steps">
                <li><h3>Repérez un prix</h3><p>Consultez les prix sans compte, par produit et par marché.</p></li>
                <li><h3>Demandez un contact</h3><p>Avec un compte acheteur, envoyez votre besoin depuis la fiche du prix.</p></li>
                <li><h3>Échangez avec le producteur</h3><p>Après vérification, l’équipe vous transmet ses coordonnées et le prévient par SMS.</p></li>
            </ol>
        </section>

        <section className="bl-section bl-two">
            <div><h2>Marchés suivis</h2><p className="bl-section-intro">{data.marketCount} marché{data.marketCount > 1 ? 's' : ''} visité{data.marketCount > 1 ? 's' : ''} par l’équipe de collecte.</p>
                <ul className="bl-list">{(data.markets || []).map((market) => <li key={market.id}><span><strong>{market.name}</strong><span className="bl-sub">{market.commune || 'Bénin'}</span></span><a href={`${route.prices}?market=${market.id}`}>Prix de ce marché</a></li>)}</ul></div>
            <div><h2>Produits suivis</h2><p className="bl-section-intro">{data.productCount} produit{data.productCount > 1 ? 's' : ''} maraîcher{data.productCount > 1 ? 's' : ''}, de la tomate aux légumes-feuilles.</p>
                <ul className="bl-list">{(data.products || []).map((product) => <li key={product.id}><span className="bl-product"><img src={productImage(product.name)} alt="" width="40" height="40" loading="lazy" /><strong>{product.name}</strong></span><a href={`${route.prices}?product=${product.id}`}>Prix de ce produit</a></li>)}</ul></div>
        </section>
        <p className="bl-note">Un prix relevé est un repère, pas un prix garanti : la qualité, le volume et le moment de la vente le font varier.</p>
    </>;
}

function PricesPage({ data }) {
    const query = new URLSearchParams(window.location.search);
    const canAlert = config.user && !config.user.isAdmin;
    // Rows with nothing to say (no quantity, no price in the window) are noise: drop them.
    const trends = (data.trends || []).filter((t) => t.offer_quantity || t.demand_quantity || t.average_price);
    return <>
        <div className="bl-page-head"><h1>Prix relevés</h1><p className="bl-lead">{number.format(data.total)} prix publiés, du plus récent au plus ancien. Filtrez par produit ou par marché.</p></div>
        <DemoNotice />
        {data.alertStatus && <Flash message={data.alertStatus} />}{data.alertError && <Flash message={data.alertError} error />}
        <form className="bl-filters" method="GET" action={route.prices} role="search">
            <label className="bl-field">Produit<select name="product" defaultValue={data.selectedProduct || ''}><option value="">Tous les produits</option>{data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label className="bl-field">Marché<select name="market" defaultValue={data.selectedMarket || ''}><option value="">Tous les marchés</option>{data.markets.map((m) => <option key={m.id} value={m.id}>{m.name}{m.commune ? `, ${m.commune}` : ''}</option>)}</select></label>
            <label className="bl-field">Recherche<input type="search" name="q" defaultValue={query.get('q') || ''} placeholder="Tomate, Dantokpa, Bohicon…" /></label>
            <button className="bl-button" type="submit">Afficher les prix</button>
        </form>
        {data.items.length ? <Bulletin rows={data.items} withDate /> : <Empty title="Aucun prix pour ces critères" text="Essayez un autre produit ou un autre marché, ou retirez la recherche." />}
        <Pagination currentPage={data.currentPage} lastPage={data.lastPage} />

        <section className="bl-section" id="alerte" aria-labelledby="alert-title">
            <h2 id="alert-title">Recevoir une alerte de prix</h2>
            <p className="bl-section-intro">Recevez un SMS ou un message WhatsApp quand un nouveau prix est publié pour un produit, éventuellement sous un prix plafond.</p>
            {canAlert ? <form className="bl-panel bl-form" method="POST" action={route.priceAlerts}><input type="hidden" name="_token" value={config.csrf} />
                <div className="bl-form-grid">
                    <label className="bl-field">Produit<select name="product_id" required defaultValue={data.selectedProduct || ''}><option value="">Choisir un produit</option>{data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
                    <label className="bl-field">Marché<select name="market_id" defaultValue={data.selectedMarket || ''}><option value="">Tous les marchés</option>{data.markets.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
                    <label className="bl-field">Prix plafond en F CFA <small>Facultatif</small><input type="number" name="target_price_xof" min="1" inputMode="numeric" placeholder="Par exemple 500…" /></label>
                    <label className="bl-field">Téléphone <small>Au format international</small><input type="tel" name="phone" required placeholder="+229 01 00 00 00 00" pattern="\+[1-9][0-9]{7,14}" autoComplete="tel" /></label>
                </div>
                <label className="bl-check"><input type="checkbox" name="notification_consent" value="1" required /> J’accepte de recevoir ces alertes par SMS ou WhatsApp.</label>
                <div><button className="bl-button" type="submit">Créer l’alerte</button></div>
            </form> : config.user ? <p className="bl-section-intro">Les alertes sont réservées aux comptes acheteurs.</p>
                : <p><a className="bl-button is-quiet" href={route.login}>Se connecter pour créer une alerte</a></p>}
        </section>

        {trends.length > 0 && <section className="bl-section" aria-labelledby="trends-title">
            <h2 id="trends-title">Offre et demande sur 30 jours</h2>
            <p className="bl-section-intro">Quantités déclarées par les producteurs et par les acheteurs, et prix moyen comparé aux 30 jours précédents.</p>
            <table className="bl-bulletin"><thead><tr><th scope="col">Produit</th><th scope="col">Marché</th><th scope="col" className="is-num">Offre</th><th scope="col" className="is-num">Demande</th><th scope="col" className="is-num">Prix moyen</th><th scope="col" className="is-num">Évolution</th></tr></thead>
                <tbody>{trends.map((t, i) => <tr key={`${t.product}-${t.market}-${i}`}><td>{t.product}</td><td>{t.market}</td><td className="is-num">{t.offer_quantity ? `${number.format(t.offer_quantity)} ${t.unit || ''}` : '—'}</td><td className="is-num">{t.demand_quantity ? `${number.format(t.demand_quantity)} ${t.unit || ''}` : '—'}</td><td className="is-num">{t.average_price ? `${number.format(t.average_price)} F` : '—'}</td><td className="is-num">{t.price_change_percent === null ? <span className="bl-change is-new">Pas assez de relevés</span> : <Change value={t.price_change_percent} />}</td></tr>)}</tbody></table>
        </section>}
    </>;
}

function DirectoryPage({ data, type }) {
    const markets = type === 'markets';
    return <>
        <div className="bl-page-head"><h1>{markets ? 'Marchés suivis' : 'Produits suivis'}</h1><p className="bl-lead">{markets ? 'Les marchés où l’équipe relève les prix, avec leurs informations pratiques.' : 'Les produits maraîchers dont les prix sont relevés, avec leur unité de vente.'}</p></div>
        <DemoNotice />
        <form className="bl-search" method="GET" action={markets ? route.markets : route.products} role="search"><label className="bl-sr-only" htmlFor="directory-q">{markets ? 'Rechercher un marché ou une commune' : 'Rechercher un produit'}</label><input id="directory-q" type="search" name="q" defaultValue={data.query || ''} placeholder={markets ? 'Dantokpa, Cotonou…' : 'Tomate, piment…'} /><button className="bl-button" type="submit">Rechercher</button></form>
        <p className="bl-count">{data.total} {markets ? 'marché' : 'produit'}{data.total > 1 ? 's' : ''}</p>
        {data.items.length ? <ul className="bl-list is-directory">{data.items.map((item) => <li key={item.id}>
            {markets ? <span><strong>{item.name}</strong><span className="bl-sub">{[item.commune, item.department].filter(Boolean).join(', ') || 'Bénin'}{item.opening_hours ? `. ${item.opening_hours}` : ''}{item.contact_phone ? `. ${item.contact_phone}` : ''}</span>{item.latitude && <a href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}>Voir sur la carte</a>}</span>
                : <span className="bl-product"><img src={productImage(item.name, item.image_url)} alt="" width="40" height="40" loading="lazy" /><span><strong>{item.name}</strong><span className="bl-sub">{item.category ? `${item.category}, vendu ` : 'Vendu '}par {String(item.unit || '').toLocaleLowerCase('fr-FR')}</span></span></span>}
            <span className="bl-sub">{item.published_observations_count} prix publié{item.published_observations_count > 1 ? 's' : ''}</span>
            <a href={`${route.prices}?${markets ? 'market' : 'product'}=${item.id}`}>Voir les prix</a>
        </li>)}</ul> : <Empty title={markets ? 'Aucun marché trouvé' : 'Aucun produit trouvé'} text="Vérifiez l’orthographe ou essayez un autre nom." />}
        <Pagination currentPage={data.currentPage} lastPage={data.lastPage} />
    </>;
}

function AboutPage({ data }) {
    return <div className="bl-page-head" style={{ maxWidth: 760 }}>
        <h1>Une information de marché, utile et vérifiée</h1>
        <p className="bl-lead">Producteurs, commerçants et transformateurs ont besoin de savoir à quel prix se vendent les légumes, aujourd’hui et sur leur marché. Cette plateforme publie ces prix et met en relation acheteurs et producteurs.</p>
        <section className="bl-section"><h2>D’où viennent les prix</h2><p>Une équipe de collecte relève les prix directement sur {data.marketCount} marché{data.marketCount > 1 ? 's' : ''} du Bénin, pour {data.productCount} produit{data.productCount > 1 ? 's' : ''}. Chaque relevé est vérifié avant d’être publié : {number.format(data.publishedCount)} prix le sont aujourd’hui.</p></section>
        <section className="bl-section"><h2>Comment les lire</h2><p>Un prix est toujours lié à une unité de vente (kilo, panier, botte…), à un marché et à une date. Comparez des prix qui partagent la même unité. Le prix final dépend aussi de la qualité, du volume et du moment de la vente.</p></section>
        <section className="bl-section"><h2>La mise en relation</h2><p>Avec un compte acheteur, vous pouvez demander à être mis en relation avec un producteur depuis la fiche d’un prix. L’équipe vérifie la demande, transmet les coordonnées et prévient le producteur par SMS. Avant une nouvelle demande, vous indiquez si la vente a eu lieu.</p>
            <div className="bl-actions"><a className="bl-button" href={route.prices}>Consulter les prix</a>{!config.user && <a className="bl-button is-quiet" href={route.register}>Créer un compte acheteur</a>}</div></section>
    </div>;
}

function DetailPage({ data }) {
    const item = data.observation;
    return <>
        <a className="bl-back" href={route.prices}><Icon name="arrow-left" />Tous les prix</a>
        <DemoNotice />
        {data.error && <Flash message={data.error} error />}
        <div className="bl-detail">
            <article>
                <div className="bl-detail-head"><img src={productImage(item.product.name, item.product.image_url)} alt="" width="88" height="88" fetchPriority="high" /><div><h1 className="bl-title">{item.product.name}</h1><p className="bl-sub" style={{ fontSize: 'var(--t-m)' }}>{item.market.name}{item.market.commune ? `, ${item.market.commune}` : ''}</p></div></div>
                <p className="bl-detail-price">{number.format(item.price_xof)} F<small>CFA par {String(item.unit_snapshot).toLocaleLowerCase('fr-FR')}</small></p>
                <dl className="bl-facts">
                    <div><dt>Relevé le</dt><dd>{item.observed_at}</dd></div>
                    <div><dt>Qualité</dt><dd>{item.quality || 'Non précisée'}</dd></div>
                    <div><dt>Quantité disponible</dt><dd>{item.available_quantity ? `${number.format(item.available_quantity)} ${item.unit_snapshot}` : 'Non précisée'}</dd></div>
                    <div><dt>Département</dt><dd>{item.market.department || 'Non précisé'}</dd></div>
                </dl>
                <p className="bl-note">Ce prix est un repère relevé sur le marché, pas un prix garanti.</p>
            </article>
            <section className="bl-panel" aria-labelledby="contact-title">
                <h2 id="contact-title" style={{ fontFamily: 'var(--f-display)', fontSize: 'var(--t-xl)', margin: '0 0 6px' }}>Acheter ce produit</h2>
                <p className="bl-section-intro">Décrivez votre besoin. L’équipe vérifie la demande, puis vous transmet les coordonnées d’un producteur de ce marché.</p>
                {config.user ? (data.hasUndeclaredTransaction
                    ? <p className="bl-demo">Indiquez d’abord si votre dernière mise en relation a abouti, dans <a href={route.requests}>Mes demandes</a>.</p>
                    : <form method="POST" action={`${route.contactPrefix}/${item.id}/demande`} className="bl-form"><input type="hidden" name="_token" value={config.csrf} />
                        <label className="bl-field">Téléphone <small>Au format international</small><input name="phone" type="tel" required placeholder="+229 01 00 00 00 00" pattern="\+[1-9][0-9]{7,14}" autoComplete="tel" /></label>
                        <label className="bl-field">Quantité souhaitée, en {String(item.unit_snapshot).toLocaleLowerCase('fr-FR')} <small>Facultatif</small><input type="number" name="requested_quantity" min="0.001" step="0.001" inputMode="decimal" /></label>
                        <label className="bl-field">Organisation <small>Facultatif</small><input name="organization" autoComplete="organization" /></label>
                        <label className="bl-field">Délai ou précision <small>Facultatif</small><input name="requested_volume" placeholder="Livraison cette semaine…" /></label>
                        <label className="bl-field">Message <small>Facultatif</small><textarea name="message" rows="3" /></label>
                        <label className="bl-check"><input type="checkbox" name="notification_consent" value="1" required /> J’accepte d’être contacté au sujet de cette demande.</label>
                        <div><button className="bl-button" type="submit">Envoyer la demande</button></div>
                    </form>)
                    : <div className="bl-actions" style={{ marginTop: 8 }}><a className="bl-button" href={route.login}>Se connecter</a><a className="bl-button is-quiet" href={route.register}>Créer un compte acheteur</a></div>}
            </section>
        </div>
    </>;
}

const statusLabels = { pending: 'En cours de vérification', approved: 'Acceptée', rejected: 'Refusée', completed: 'Terminée' };

function RequestsPage({ data }) {
    return <>
        <div className="bl-page-head"><h1>Mes demandes</h1><p className="bl-lead">Le suivi de vos mises en relation avec les producteurs, et vos alertes de prix.</p></div>
        {data.statusMessage && <Flash message={data.statusMessage} />}{data.error && <Flash message={data.error} error />}
        {data.items.length ? <div className="bl-requests">{data.items.map((item) => <article className="bl-request" key={item.id}>
            <div><span className="bl-sub">Envoyée le {item.created_at}</span><h3>{item.product}, {item.market}</h3><p>{item.requested_quantity ? `${number.format(item.requested_quantity)} ${item.requested_unit_snapshot || ''}` : 'Quantité non précisée'}{item.requested_volume ? `. ${item.requested_volume}` : ''}</p></div>
            <span className={`bl-status is-${item.status}`}>{statusLabels[item.status] || item.status}</span>
            {(item.producer || item.transaction_declared_at || item.status === 'approved') && <div className="bl-request-extra">
                {item.producer && <p><strong>Producteur :</strong> {item.producer.name}, <a href={`tel:${item.producer.phone}`}>{item.producer.phone}</a></p>}
                {item.status === 'approved' && !item.transaction_declared_at && <form method="POST" action={`${route.transactionPrefix}/${item.id}/transaction`}><input type="hidden" name="_token" value={config.csrf} /><input type="hidden" name="_method" value="PATCH" /><label className="bl-field">La vente a-t-elle eu lieu ?<select name="transaction_happened" required defaultValue=""><option value="" disabled>Choisir</option><option value="1">Oui, la vente a eu lieu</option><option value="0">Non</option></select></label><button className="bl-button" type="submit">Enregistrer la réponse</button></form>}
                {item.transaction_declared_at && <p>Réponse enregistrée le {item.transaction_declared_at} : {item.transaction_happened ? 'la vente a eu lieu' : 'pas de vente'}.</p>}
            </div>}
        </article>)}</div> : <Empty title="Aucune demande pour l’instant" text="Ouvrez la fiche d’un prix pour demander à être mis en relation avec un producteur."><div className="bl-actions"><a className="bl-button" href={route.prices}>Consulter les prix</a></div></Empty>}
        <Pagination currentPage={data.currentPage} lastPage={data.lastPage} />
        <section className="bl-section" aria-labelledby="alerts-title"><h2 id="alerts-title">Mes alertes de prix</h2>
            {data.priceAlerts?.length ? <ul className="bl-list">{data.priceAlerts.map((alert) => <li key={alert.id}><span><strong>{alert.product}, {alert.market || 'tous les marchés'}</strong><span className="bl-sub">{alert.target_price_xof ? `Sous ${number.format(alert.target_price_xof)} F CFA` : 'Chaque nouveau prix'}, au {alert.phone}</span></span><form method="POST" action={`${route.priceAlerts}/${alert.id}`} onSubmit={(event) => { if (!window.confirm(`Supprimer l’alerte ${alert.product} ?`)) event.preventDefault(); }}><input type="hidden" name="_token" value={config.csrf} /><input type="hidden" name="_method" value="DELETE" /><button className="bl-button is-quiet" type="submit">Supprimer l’alerte</button></form></li>)}</ul>
                : <p className="bl-section-intro">Aucune alerte. <a href={`${route.prices}#alerte`}>Créer une alerte de prix</a>.</p>}
        </section>
    </>;
}

const authTitles = {
    'auth-login': ['Se connecter', 'Accédez à vos demandes de mise en relation et à vos alertes de prix.'],
    'auth-register': ['Créer un compte acheteur', 'Un compte acheteur permet de demander les coordonnées d’un producteur.'],
    'auth-forgot': ['Mot de passe oublié', 'Indiquez votre adresse e-mail : vous recevrez un lien pour choisir un nouveau mot de passe.'],
    'auth-reset': ['Nouveau mot de passe', 'Choisissez le mot de passe qui protégera votre compte.'],
    'auth-verify': ['Confirmez votre adresse e-mail', 'Saisissez le code à six chiffres reçu par e-mail.'],
    'auth-confirm': ['Confirmez votre mot de passe', 'Cette vérification protège les réglages sensibles de votre compte.'],
};

export function AuthPage({ page, data }) {
    const [useRecovery, setUseRecovery] = useState(false);
    const [passkeysSupported, setPasskeysSupported] = useState(Boolean(window.Passkeys?.isSupported()));
    const [passkeyLoading, setPasskeyLoading] = useState(false);
    const [passkeyError, setPasskeyError] = useState('');
    const [privacyOpen, setPrivacyOpen] = useState(false);
    const [privacyAccepted, setPrivacyAccepted] = useState(false);
    useEffect(() => { document.body.classList.add('bl-body'); try { if (localStorage.getItem('market-theme') === 'dark') document.body.dataset.theme = 'dark'; } catch { /* private mode */ } }, []);
    useEffect(() => { if (page === 'auth-register') setPrivacyOpen(true); }, [page]);
    useEffect(() => {
        const ready = () => setPasskeysSupported(Boolean(window.Passkeys?.isSupported()));
        window.addEventListener('passkeys:ready', ready, { once: true });
        return () => window.removeEventListener('passkeys:ready', ready);
    }, []);
    const signInWithPasskey = async () => {
        setPasskeyLoading(true); setPasskeyError('');
        try {
            const response = await window.Passkeys.verify({ routes: { options: '/passkeys/login/options', submit: '/passkeys/login' } });
            window.location.assign(response.redirect || '/dashboard');
        } catch (error) {
            if (error.constructor?.name !== 'UserCancelledError') setPasskeyError(error.message || 'La connexion par clé d’accès n’a pas abouti. Utilisez votre mot de passe.');
        } finally { setPasskeyLoading(false); }
    };
    const fieldError = (name) => data.errors?.[name]?.[0] && <small className="bl-field-error" role="alert">{data.errors[name].join(' ')}</small>;
    const passwordHint = <small>{data.passwordHint || '8 caractères minimum.'}</small>;
    const csrf = <input type="hidden" name="_token" value={config.csrf} />;
    const [heading, description] = page === 'auth-two-factor'
        ? (useRecovery ? ['Code de récupération', 'Saisissez l’un de vos codes de secours.'] : ['Vérification en deux étapes', 'Saisissez le code affiché par votre application d’authentification.'])
        : (authTitles[page] || authTitles['auth-login']);
    const status = data.statusMessage === 'verification-code-sent' ? 'Un nouveau code vous a été envoyé par e-mail.' : data.statusMessage === 'verification-link-sent' ? 'Un nouveau lien vous a été envoyé par e-mail.' : data.statusMessage;
    const small = { fontSize: 'var(--t-s)' };

    let form;
    if (page === 'auth-login') form = <>
        {passkeysSupported && <div className="bl-form"><button className="bl-button is-quiet" type="button" onClick={signInWithPasskey} disabled={passkeyLoading}>{passkeyLoading ? 'Connexion…' : 'Se connecter avec une clé d’accès'}</button>{passkeyError && <small className="bl-field-error">{passkeyError}</small>}<div className="bl-divider">ou avec votre mot de passe</div></div>}
        <form method="POST" action={route.loginStore} className="bl-form" style={{ marginTop: passkeysSupported ? 16 : 0 }}>{csrf}
            <label className="bl-field">Adresse e-mail ou identifiant<input name="email" type="text" required autoComplete="username" spellCheck={false} autoCapitalize="none" autoFocus defaultValue={data.email} />{fieldError('email')}</label>
            <label className="bl-field">Mot de passe<input name="password" type="password" required autoComplete="current-password" />{fieldError('password')}</label>
            <div className="bl-auth-row"><label className="bl-check"><input name="remember" type="checkbox" value="1" /> Rester connecté</label><a href={route.passwordRequest}>Mot de passe oublié ?</a></div>
            <button className="bl-button" type="submit">Se connecter</button>
            <p className="bl-sub" style={small}>Pas encore de compte ? <a href={route.register}>Créer un compte acheteur</a></p>
        </form></>;
    else if (page === 'auth-register') form = <form method="POST" action={route.registerStore} className="bl-form">{csrf}
        <label className="bl-field">Nom complet<input name="name" required autoComplete="name" autoFocus defaultValue={data.name} />{fieldError('name')}</label>
        <label className="bl-field">Adresse e-mail<input name="email" type="email" required autoComplete="email" spellCheck={false} defaultValue={data.email} />{fieldError('email')}</label>
        <label className="bl-field">Mot de passe {passwordHint}<input name="password" type="password" required minLength="8" autoComplete="new-password" />{fieldError('password')}</label>
        <label className="bl-field">Confirmer le mot de passe<input name="password_confirmation" type="password" required minLength="8" autoComplete="new-password" /></label>
        <div><label className="bl-check"><input type="checkbox" name="privacy_accepted" value="1" required checked={privacyAccepted} onChange={(event) => setPrivacyAccepted(event.target.checked)} /> J’accepte la politique de confidentialité.</label> <button className="bl-text-button" type="button" onClick={() => setPrivacyOpen(true)}>Lire la politique</button>{fieldError('privacy_accepted')}</div>
        <button className="bl-button" type="submit">Créer mon compte</button>
        <p className="bl-sub" style={small}>Déjà inscrit ? <a href={route.login}>Se connecter</a></p>
    </form>;
    else if (page === 'auth-forgot') form = <form method="POST" action={route.passwordEmail} className="bl-form">{csrf}<label className="bl-field">Adresse e-mail<input name="email" type="email" required autoFocus autoComplete="email" defaultValue={data.email} />{fieldError('email')}</label><button className="bl-button" type="submit">Recevoir le lien</button><p className="bl-sub" style={small}><a href={route.login}>Retour à la connexion</a></p></form>;
    else if (page === 'auth-reset') form = <form method="POST" action={route.passwordUpdate} className="bl-form">{csrf}<input type="hidden" name="token" value={data.token || ''} /><label className="bl-field">Adresse e-mail<input name="email" type="email" required autoComplete="email" defaultValue={data.email} />{fieldError('email')}</label><label className="bl-field">Nouveau mot de passe {passwordHint}<input name="password" type="password" required minLength="8" autoComplete="new-password" />{fieldError('password')}</label><label className="bl-field">Confirmer le mot de passe<input name="password_confirmation" type="password" required minLength="8" autoComplete="new-password" /></label><button className="bl-button" type="submit">Enregistrer le mot de passe</button></form>;
    else if (page === 'auth-verify') form = <div className="bl-form"><form method="POST" action={route.verificationCodeVerify} className="bl-form">{csrf}<label className="bl-field">Code à six chiffres<input name="code" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" minLength="6" required autoFocus autoComplete="one-time-code" spellCheck={false} />{fieldError('code')}</label><button className="bl-button" type="submit">Confirmer mon adresse</button></form><form method="POST" action={route.verificationCodeResend}>{csrf}<button className="bl-button is-quiet" type="submit">Renvoyer le code</button></form><form method="POST" action={route.logout}>{csrf}<button className="bl-text-button" type="submit">Se déconnecter</button></form></div>;
    else if (page === 'auth-two-factor') form = <form method="POST" action={route.twoFactorStore} className="bl-form">{csrf}{useRecovery ? <label className="bl-field">Code de récupération<input name="recovery_code" required autoFocus autoComplete="one-time-code" />{fieldError('recovery_code')}</label> : <label className="bl-field">Code à six chiffres<input name="code" inputMode="numeric" maxLength="6" required autoFocus autoComplete="one-time-code" spellCheck={false} />{fieldError('code')}</label>}<button className="bl-button" type="submit">Continuer</button><button className="bl-text-button" type="button" onClick={() => setUseRecovery((value) => !value)}>{useRecovery ? 'Utiliser le code de l’application' : 'Utiliser un code de récupération'}</button></form>;
    else form = <form method="POST" action={route.confirmPasswordStore} className="bl-form">{csrf}<label className="bl-field">Mot de passe<input name="password" type="password" required autoFocus autoComplete="current-password" />{fieldError('password')}</label><button className="bl-button" type="submit">Confirmer</button></form>;

    return <div className="bl-auth">
        <aside className="bl-auth-side">
            <a className="bl-brand" href={route.home}><img src="/images/logo.png" alt="" width="44" height="44" /><span className="bl-brand-name" translate="no">Marchés maraîchers<small>Prix des légumes au Bénin</small></span></a>
            <div><h2>Le bon prix, au bon marché, avec le bon producteur.</h2><p>Les prix sont relevés sur les marchés par l’équipe de collecte. Avec un compte acheteur, vous êtes mis en relation avec les producteurs.</p></div>
            <div className="bl-auth-sample" aria-hidden="true"><div><span>Tomate, Dantokpa</span><b>450 F</b></div><div><span>Piment, Bohicon</span><b>1&nbsp;200 F</b></div><div><span>Oignon, Ouando</span><b>390 F</b></div></div>
        </aside>
        <main className="bl-auth-main"><div className="bl-auth-form">
            <h1>{heading}</h1><p>{description}</p>
            {status && <div className="bl-flash" role="status">{status}</div>}
            {Object.keys(data.errors || {}).length > 0 && <div className="bl-flash is-error" role="alert">Vérifiez les champs signalés.</div>}
            {form}
            <p style={{ marginTop: 28 }}><a className="bl-back" href={route.home}><Icon name="arrow-left" />Retour aux prix</a></p>
        </div></main>
        {privacyOpen && page === 'auth-register' && <div className="bl-dialog-backdrop" role="presentation" onClick={() => setPrivacyOpen(false)}><section className="bl-dialog" role="dialog" aria-modal="true" aria-labelledby="privacy-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="privacy-title">Vos données et vos droits</h2>
            <p>Pour créer votre compte, nous enregistrons votre nom, votre adresse e-mail et votre mot de passe (chiffré). Ils servent à confirmer votre adresse, à sécuriser vos demandes et à vous recontacter.</p>
            <ul><li>Vos données ne sont pas vendues. Les coordonnées des producteurs ne sont transmises qu’après vérification de votre demande.</li><li>Vous pouvez consulter, corriger ou supprimer vos données depuis les paramètres du compte.</li><li>Dans l’application mobile, votre session reste dans le stockage sécurisé du téléphone.</li></ul>
            <p><a href={route.privacy} target="_blank" rel="noreferrer">Lire la politique complète</a></p>
            <div className="bl-actions"><button className="bl-button" type="button" onClick={() => { setPrivacyAccepted(true); setPrivacyOpen(false); }}>J’accepte</button><button className="bl-button is-quiet" type="button" onClick={() => { setPrivacyAccepted(false); setPrivacyOpen(false); }}>Plus tard</button></div>
        </section></div>}
    </div>;
}

export function PublicApp({ page, props }) {
    useEffect(() => { document.body.classList.add('bl-body'); }, []);
    let content;
    if (page === 'home') content = <HomePage data={props} />;
    else if (page === 'prices') content = <PricesPage data={props} />;
    else if (page === 'markets' || page === 'products') content = <DirectoryPage data={props} type={page} />;
    else if (page === 'about') content = <AboutPage data={props} />;
    else if (page === 'detail') content = <DetailPage data={props} />;
    else if (page === 'requests') content = <RequestsPage data={props} />;
    return <><a className="bl-sr-only" href="#contenu">Aller au contenu</a><Header /><main className="bl-main" id="contenu"><div className="bl-wrap">{content}</div></main><Footer /></>;
}
