//! What each component name of a document stands for, by the priority of spec §6.3: local definitions and listed
//! imports, then wildcard imports and `@compmd/core` at one level, then ambient packs.

use super::ComponentId;
use compmd_pack::PackName;
use std::collections::BTreeMap;

/// Where a name comes from, highest priority first.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub enum Level {
    /// A definition fence of the document.
    Local,
    /// An import that lists the name.
    Listed,
    /// A wildcard (`"*"`) import.
    Wildcard,
    /// `@compmd/core`, at the wildcard imports' level.
    Core,
    /// An ambient pack the processor provides.
    Ambient,
}

/// What a name stands for.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub enum Binding {
    /// A component, from this level.
    Component(ComponentId, Level),
    /// A name several sources of one level provide: wildcard imports, or one and `@compmd/core`, or ambient packs.
    /// Using it is F023, naming them.
    Ambiguous(Vec<String>),
    /// A name from an import that failed: its uses render fallbacks, without F002.
    Dropped,
    /// A name from an import of a pack the host is still getting, this one (spec §6.4): its uses render their
    /// fallbacks marked as pending, without a diagnostic.
    Pending(PackName),
}

/// The component names of a document.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Names {
    bindings: BTreeMap<String, Binding>,
    /// Whether a wildcard import failed, so that a name may be one of its unknown names.
    incomplete: bool,
    /// The pack of a pending wildcard import, whose names aren't known yet: a name nothing else provides may be one.
    pending: Option<Binding>,
}

impl Names {
    /// What `name` stands for; `None` when nothing provides it (F002).
    #[must_use]
    pub fn get(&self, name: &str) -> Option<&Binding> {
        const DROPPED: &Binding = &Binding::Dropped;
        self.bindings
            .get(name)
            .or(self.pending.as_ref())
            .or_else(|| self.incomplete.then_some(DROPPED))
    }

    /// Every name, for suggestions.
    pub fn all(&self) -> impl Iterator<Item = &str> {
        self.bindings.keys().map(String::as_str)
    }

    /// Every name that stands for a component, with it.
    pub(crate) fn components(&self) -> impl Iterator<Item = (&str, ComponentId)> {
        self.leveled().map(|(name, id, _)| (name, id))
    }

    /// Every name that stands for a component, with it and its level.
    pub(crate) fn leveled(&self) -> impl Iterator<Item = (&str, ComponentId, Level)> {
        self.bindings
            .iter()
            .filter_map(|(name, binding)| match binding {
                Binding::Component(id, level) => Some((name.as_str(), *id, *level)),
                Binding::Ambiguous(_) | Binding::Dropped | Binding::Pending(_) => None,
            })
    }
}

impl Level {
    /// Its rank among the levels of spec §6.3, 0 the highest: wildcard imports and `@compmd/core` share one.
    pub(crate) fn rank(self) -> u8 {
        match self {
            Self::Local => 0,
            Self::Listed => 1,
            Self::Wildcard | Self::Core => 2,
            Self::Ambient => 3,
        }
    }
}

/// The code renderer of a language in a document (spec §6.3, §7.7).
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Renderer {
    /// The component, by the name the document gives it.
    Component(String, ComponentId),
    /// Two or more at the highest level that has one, by their names: a block of the language is F023.
    Ambiguous(Vec<String>),
}

/// Collects a document's names level by level.
#[derive(Debug, Default)]
pub(crate) struct Builder {
    /// Local definitions and listed imports.
    declared: BTreeMap<String, Binding>,
    /// Wildcard imports and `@compmd/core`: each name's components, with the sources providing them.
    shared: BTreeMap<String, Vec<(ComponentId, String, Level)>>,
    /// Ambient packs: each name's components, with the packs providing them, whatever order the host lists them in.
    ambient: BTreeMap<String, Vec<(ComponentId, String, Level)>>,
    incomplete: bool,
    pending: Option<Binding>,
}

impl Builder {
    /// Whether a local definition or a listed import already declared `name`.
    pub(crate) fn is_declared(&self, name: &str) -> bool {
        self.declared.contains_key(name)
    }

    /// What `name` stands for at the first two levels.
    pub(crate) fn declared(&self, name: &str) -> Option<&Binding> {
        self.declared.get(name)
    }

    /// Declares `name` at the first two levels; the caller has checked it isn't declared yet (F013).
    pub(crate) fn declare(&mut self, name: &str, binding: Binding) {
        self.declared.insert(name.to_string(), binding);
    }

    /// Adds `name` from a wildcard import or `@compmd/core`, named `source`.
    pub(crate) fn share(&mut self, name: &str, id: ComponentId, source: &str, level: Level) {
        provide(&mut self.shared, name, (id, source, level));
    }

    /// Adds `name` from the ambient pack `pack`.
    pub(crate) fn ambient(&mut self, name: &str, id: ComponentId, pack: &str) {
        provide(&mut self.ambient, name, (id, pack, Level::Ambient));
    }

    /// Notes that a wildcard import failed.
    pub(crate) fn incomplete(&mut self) {
        self.incomplete = true;
    }

    /// Notes that a wildcard import of `pack` is pending; the first such pack is the one its unknown names wait for.
    pub(crate) fn pending(&mut self, pack: &PackName) {
        self.pending
            .get_or_insert_with(|| Binding::Pending(pack.clone()));
    }

    /// The names, each with what the highest level gives it.
    pub(crate) fn build(self) -> Names {
        let mut bindings = self.declared;
        // Ambient packs have no order among them: their sources are named the same whatever the host's list says.
        let ambient = self.ambient.into_iter().map(|(name, mut providers)| {
            providers.sort_by(|a, b| a.1.cmp(&b.1));
            (name, providers)
        });
        for (name, providers) in self.shared.into_iter().chain(ambient) {
            bindings
                .entry(name)
                .or_insert_with(|| match &providers[..] {
                    [(id, _, level)] => Binding::Component(*id, *level),
                    _ => Binding::Ambiguous(
                        providers.into_iter().map(|(_, source, _)| source).collect(),
                    ),
                });
        }
        Names {
            bindings,
            incomplete: self.incomplete,
            pending: self.pending,
        }
    }
}

/// Adds `name`'s component from a source to `level`'s providers, once: a component two sources give (one re-exporting
/// the other's) is one.
fn provide(
    level: &mut BTreeMap<String, Vec<(ComponentId, String, Level)>>,
    name: &str,
    (id, source, rank): (ComponentId, &str, Level),
) {
    let providers = level.entry(name.to_string()).or_default();
    if !providers.iter().any(|(known, ..)| *known == id) {
        providers.push((id, source.to_string(), rank));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn higher_levels_win_and_one_level_can_be_ambiguous() {
        let mut names = Builder::default();
        names.declare("card", Binding::Component(ComponentId(0), Level::Local));
        names.share("card", ComponentId(1), "./ui.comp.md", Level::Wildcard);
        names.share("chip", ComponentId(2), "./one.comp.md", Level::Wildcard);
        names.share("chip", ComponentId(3), "./two.comp.md", Level::Wildcard);
        names.share("row", ComponentId(4), "@compmd/core", Level::Core);
        names.share(
            "row",
            ComponentId(4),
            "./re-export.comp.md",
            Level::Wildcard,
        );
        names.ambient("row", ComponentId(5), "@acme/rows");
        names.ambient("list-view", ComponentId(6), "@kit/views");
        names.ambient("list-view", ComponentId(7), "@acme/views");
        names.ambient("chart", ComponentId(8), "@kit/charts");
        names.ambient("chart", ComponentId(8), "@kit/all");
        assert!(names.is_declared("card"));
        let names = names.build();
        assert_eq!(
            names.get("card"),
            Some(&Binding::Component(ComponentId(0), Level::Local))
        );
        assert_eq!(
            names.get("chip"),
            Some(&Binding::Ambiguous(vec![
                "./one.comp.md".into(),
                "./two.comp.md".into()
            ]))
        );
        assert_eq!(
            names.get("row"),
            Some(&Binding::Component(ComponentId(4), Level::Core))
        );
        assert_eq!(
            names.get("list-view"),
            Some(&Binding::Ambiguous(vec![
                "@acme/views".into(),
                "@kit/views".into()
            ])),
            "two ambient packs, named in one order whatever the host's"
        );
        assert_eq!(
            names.get("chart"),
            Some(&Binding::Component(ComponentId(8), Level::Ambient)),
            "one component two ambient packs give"
        );
        assert_eq!(names.get("nothing"), None);
        assert_eq!(names.all().count(), 5);
    }

    #[test]
    fn levels_rank_local_then_listed_then_wildcard_and_core_then_ambient() {
        let ranks = [
            Level::Local,
            Level::Listed,
            Level::Wildcard,
            Level::Core,
            Level::Ambient,
        ]
        .map(Level::rank);
        assert_eq!(ranks, [0, 1, 2, 2, 3]);
    }

    #[test]
    fn a_failed_wildcard_import_may_hold_any_name() {
        let mut names = Builder::default();
        names.incomplete();
        assert_eq!(names.build().get("anything"), Some(&Binding::Dropped));
    }

    #[test]
    fn a_pending_wildcard_import_may_hold_any_name_the_others_dont() {
        let mut names = Builder::default();
        names.declare("card", Binding::Component(ComponentId(0), Level::Local));
        names.incomplete();
        let charts: PackName = "@kit/charts".parse().expect("a name");
        names.pending(&charts);
        names.pending(&"@kit/maps".parse().expect("a name"));
        let names = names.build();
        assert_eq!(names.get("chart"), Some(&Binding::Pending(charts)));
        assert_eq!(
            names.get("card"),
            Some(&Binding::Component(ComponentId(0), Level::Local))
        );
    }
}
