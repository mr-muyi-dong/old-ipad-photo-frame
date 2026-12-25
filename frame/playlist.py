"""Build a de-duplicated playlist from selected people/albums."""
def build_playlist(store, client_factory, settings, rng=None):
    """Return [{account, item_id}] for the device's selections.

    client_factory(dsm_url) -> DsmClient. Accounts whose session expired
    are skipped (the UI surfaces this via /api/people) instead of failing
    the whole playlist.
    """
    wanted_people = {}
    for key in settings.get("people", []):
        account, _, name = key.partition("|")
        if account and name:
            wanted_people.setdefault(account, set()).add(name)
    wanted_albums = {}
    for key in settings.get("albums", []):
        parts = key.split("|", 2)
        if len(parts) == 3 and parts[1].isdigit():
            wanted_albums.setdefault(parts[0], set()).add(int(parts[1]))

    seen = set()
    out = []
    dsm_url = store.dsm_url()
    if not dsm_url:
        return out
    client = client_factory(dsm_url)
    for account in sorted(set(list(wanted_people) + list(wanted_albums))):
        sid = store.sid(account)
        if not sid:
            continue
        try:
            if account in wanted_people:
                by_name = {p["name"]: p for p in client.people(sid)}
                for name in wanted_people[account]:
                    person = by_name.get(name)
                    if person:
                        for item in client.person_items(sid, person["id"]):
                            key = (account, item["id"])
                            if key not in seen:
                                seen.add(key)
                                out.append({"account": account, "item_id": item["id"]})
            for album_id in wanted_albums.get(account, ()):
                for item in client.album_items(sid, album_id):
                    key = (account, item["id"])
                    if key not in seen:
                        seen.add(key)
                        out.append({"account": account, "item_id": item["id"]})
        except Exception:
            continue
    # Stable order: the frontend shuffle-bag owns randomisation so a
    # cycle never repeats and survives page refresh.
    return out
