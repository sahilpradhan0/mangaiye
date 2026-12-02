export default function ShopLoading() {
  return (
    <main className="wrap shop-loading" aria-busy="true">
      <div className="shop-loading-intro">
        <span className="shop-loading-spinner" aria-hidden="true" />
        <div>
          <h1>Getting the menu ready</h1>
          <p className="muted" role="status">Just a moment while we load this shop.</p>
        </div>
      </div>
      <div className="shop-loading-list" aria-hidden="true">
        {[1, 2, 3].map((item) => (
          <div className="shop-loading-card" key={item}>
            <span className="shop-loading-image" />
            <span className="shop-loading-lines">
              <span />
              <span />
              <span />
            </span>
          </div>
        ))}
      </div>
    </main>
  );
}
