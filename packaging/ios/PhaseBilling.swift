//
//  PhaseBilling.swift
//  PHASE: Rugby Manager
//
//  The Apple half of the purchase bridge. Drop this and PhaseBilling.m into
//  the generated App target (see README.md §5); nothing else in the Xcode
//  project needs editing.
//
//  WHAT IT IS. src/game/monetise.ts defines a four-method contract - details,
//  buy, owned, consume - and knows nothing about any store. src/game/storekit.ts
//  dresses this class in that contract. So the game asks for a purchase, this
//  asks StoreKit, and nothing in between knows which platform it is on.
//
//  THE ONE DESIGN DECISION WORTH READING: CONSUMABLES ARE LEFT UNFINISHED.
//
//  A consumable - the four board injections, Full Fitness, the tip jar and
//  the repeat ground, seven in all - is bought here and its transaction is
//  deliberately NOT finished at purchase. It is
//  finished by consume(sku), which the game calls only after the career has
//  actually kept what was bought.
//
//  That is not a flourish, it is the recovery path. An unfinished transaction
//  survives a crash, a force-quit, a flat battery and a reinstall: StoreKit
//  hands it back through Transaction.unfinished on the next launch, owned()
//  reports it, and the game's existing "paid, and held" rows offer it to the
//  career again. Finish it at purchase and a customer who was interrupted
//  between paying and receiving has simply lost the money - which is the one
//  outcome monetise.ts exists to prevent.
//
//  Non-consumables are finished immediately: the entitlement itself is the
//  permanent record, and Transaction.currentEntitlements is where it lives.
//
import Foundation
import Capacitor
import StoreKit
import UIKit

@objc(PhaseBilling)
public class PhaseBilling: CAPPlugin {

    /// The repeatable products. Everything else in the catalogue is owned for
    /// ever. This list is the ONLY place the two kinds are told apart on this
    /// side, and it must match CONSUMABLE_SKUS in src/game/monetise.ts.
    private static let consumables: Set<String> = [
        "phase.inject.s", "phase.inject.m", "phase.inject.l", "phase.inject.xl",
        "phase.heal",
        // v1.1.12: "Support the game" is a tip jar, and a tip jar takes more
        // than one coin. It grants nothing, so finishing it costs nothing.
        "phase.license",
        // v1.1.14: the Estate is one build per CLUB now, and phase.estate is a
        // non-consumable the store will only ever sell once. The first ground is
        // covered by that purchase; every ground after it is one of these.
        "phase.ground",
    ]

    /// Ask-to-Buy, a purchase approved on another device, a subscription
    /// renewal we do not have: StoreKit delivers all of them here rather than
    /// through purchase(). Non-consumables are finished as they arrive;
    /// consumables are left for consume() exactly like a fresh purchase, so a
    /// parent's approval that lands on Tuesday is still offered to the career.
    private var updates: Task<Void, Never>?

    override public func load() {
        updates = Task.detached { [weak self] in
            for await update in Transaction.updates {
                // the check stops finishing transactions once the plugin is
                // gone; since 1.8.18 the instance is also needed, to tell the
                // page (notifyListeners), so it is bound rather than compared
                guard let self = self, case .verified(let t) = update else { continue }
                if !Self.consumables.contains(t.productID) {
                    await t.finish()
                }
                // TELL THE PAGE (1.8.18). Until 1.8.18 the page only re-read
                // entitlements at boot and on Restore, so an Ask-to-Buy
                // approval or a purchase finished on another device showed
                // nothing until the next launch. The page answers with
                // restore(), which grants only what it does not already hold,
                // so a purchase it also heard about through buy() costs nothing.
                await MainActor.run { self.notifyListeners("purchasesUpdated", data: [:]) }
            }
        }
    }

    deinit { updates?.cancel() }

    // MARK: - details

    /// What the store says these cost, in the customer's own storefront.
    /// displayPrice is passed through untouched: StoreKit has already
    /// formatted it for the locale and currency, and a price assembled here
    /// would be wrong in most of the world.
    @objc func details(_ call: CAPPluginCall) {
        let skus = call.getArray("skus", String.self) ?? []
        Task {
            do {
                let products = try await Product.products(for: skus)
                // 1.8.6: `micros` is the same price as a number, read only by
                // the one-time offer's check that a printed percentage is
                // true. displayPrice is still the only figure anybody sees.
                call.resolve(["products": products.map {
                    ["sku": $0.id, "price": $0.displayPrice, "title": $0.displayName,
                     "micros": NSDecimalNumber(decimal: $0.price * 1_000_000).intValue]
                }])
            } catch {
                // a configuration mistake or no network: no price, never a
                // crash and never a guess
                call.resolve(["products": []])
            }
        }
    }

    // MARK: - buy

    /// Open Apple's own purchase sheet. Every ending maps to one of the five
    /// words monetise.ts understands, and only one of them grants anything.
    @objc func buy(_ call: CAPPluginCall) {
        guard let sku = call.getString("sku") else {
            call.resolve(["outcome": "error"]); return
        }
        // Every "no" carries a cause beside its outcome word (1.8.3), so the
        // game can tell the player which kind of no it was. Before this, a
        // product StoreKit would not list and a phone with purchases switched
        // off both read as "there is no store attached to this build", and
        // the one refusal line guessed "not on sale in your country". The
        // causes are named in BillingCause in src/game/monetise.ts.
        //
        // Purchases switched off (Screen Time, a managed device) are asked
        // about first, before any product lookup.
        guard AppStore.canMakePayments else {
            call.resolve(["outcome": "unavailable", "cause": "disabled"]); return
        }
        Task {
            do {
                guard let product = try await Product.products(for: [sku]).first else {
                    // StoreKit answered and did not list this id in this
                    // customer's storefront: the IAP is not approved yet, the
                    // Paid Apps agreement is not active, or the product is not
                    // available in this territory. All of it is App Store
                    // Connect, none of it is the customer's doing.
                    call.resolve(["outcome": "unavailable", "cause": "notOffered"]); return
                }
                switch try await product.purchase() {
                case .success(let verification):
                    guard case .verified(let transaction) = verification else {
                        // StoreKit could not verify its own signature: treat
                        // it as a failure, never as a sale
                        call.resolve(["outcome": "error"]); return
                    }
                    if !Self.consumables.contains(sku) {
                        await transaction.finish()
                    }
                    // a consumable stays unfinished until consume(sku) - see
                    // the note at the top of this file
                    call.resolve(["outcome": "owned"])
                    // AND TELL THE PAGE (1.9.0). The game stops waiting at 90
                    // seconds and calls a slow sheet 'pending'; a purchase
                    // that succeeds after that resolved a call nobody was
                    // waiting on, and it does not come round again through
                    // Transaction.updates, so Pro arrived only on the next
                    // return to the app. Android already says so (Java,
                    // purchasesUpdated); the game answers with a restore,
                    // which is harmless when it was waiting after all.
                    await MainActor.run { self.notifyListeners("purchasesUpdated", data: [:]) }
                case .userCancelled:
                    // NOT an error. Telling somebody who changed their mind
                    // that something went wrong is how a purchase flow earns
                    // a one-star review.
                    call.resolve(["outcome": "cancelled"])
                case .pending:
                    // Ask-to-Buy: a parent has to approve, which can take
                    // days. Reporting this as a failure tells somebody who
                    // has paid that they have not.
                    call.resolve(["outcome": "pending"])
                @unknown default:
                    call.resolve(["outcome": "error"])
                }
            } catch Product.PurchaseError.purchaseNotAllowed {
                call.resolve(["outcome": "unavailable", "cause": "disabled"])
            } catch Product.PurchaseError.productUnavailable {
                call.resolve(["outcome": "unavailable", "cause": "notOffered"])
            } catch StoreKitError.userCancelled {
                // StoreKit can THROW a cancel (a dismissed sign-in or
                // authentication sheet) instead of returning .userCancelled;
                // it is still somebody changing their mind, not a fault
                call.resolve(["outcome": "cancelled"])
            } catch StoreKitError.notAvailableInStorefront {
                // the product is not sold in this customer's App Store
                // country: App Store Connect, not his phone
                call.resolve(["outcome": "unavailable", "cause": "notOffered", "code": "storefront"])
            } catch StoreKitError.networkError {
                call.resolve(["outcome": "error", "cause": "unreachable", "code": "network"])
            } catch StoreKitError.notEntitled {
                call.resolve(["outcome": "unavailable", "cause": "disabled", "code": "notEntitled"])
            } catch StoreKitError.systemError {
                call.resolve(["outcome": "error", "cause": "unreachable", "code": "storeFault"])
            } catch Product.PurchaseError.invalidQuantity {
                call.resolve(["outcome": "error", "cause": "config", "code": "quantity"])
            } catch is Product.PurchaseError {
                // ineligible offer, invalid offer, missing offer signature:
                // none of these is used by this game, so a set-up fault
                call.resolve(["outcome": "error", "cause": "config", "code": "purchaseError"])
            } catch {
                // FOR THE FEEDBACK REPORT (1.9.21): a heal purchase came back
                // "unreachable" and nothing could say why, because every
                // throw above landed here. The common ones now have their
                // own catch and a fixed word in "code"; what is left is still
                // "the store could not be reached", and nothing was charged.
                // Fixed words only, never the error's message.
                call.resolve(["outcome": "error", "cause": "unreachable", "code": "other"])
            }
        }
    }

    // MARK: - owned

    /// Everything this Apple ID owns that the game should honour: the
    /// permanent entitlements, plus any consumable that is paid for and not
    /// yet spent. The second half is what makes an interrupted purchase
    /// recoverable rather than lost.
    ///
    /// ONE ENTRY PER UNFINISHED CONSUMABLE (1.8.18). This used to be a Set, so
    /// two unspent purchases of the same consumable read as one, and the
    /// game's sweep - which counts receipts by how many times a SKU appears,
    /// exactly as Play reports them - could not see the second. Entitlements
    /// are still listed once; each held consumable transaction is listed
    /// separately.
    ///
    /// `ok` (1.8.18): true when both reads of StoreKit's transaction store
    /// completed and every entitlement verified. A refunded purchase is no
    /// longer in currentEntitlements, which is how the game learns to take it
    /// back (src/game/monetise.ts, revokeMissing) - so an entitlement StoreKit
    /// could not verify (a clock or certificate problem) makes the whole
    /// answer `ok: false` rather than reading as "not owned".
    ///
    /// `sync` (1.8.18): the Restore button asks for AppStore.sync() first, so
    /// a phone whose local transaction store is behind (a new device, a
    /// switched Apple ID) is brought up to date before anything is judged.
    /// It can show a sign-in sheet, so nothing else ever asks for it.
    @objc func owned(_ call: CAPPluginCall) {
        let sync = call.getBool("sync") ?? false
        Task {
            var allVerified = true
            if sync {
                // a sync the player cancelled, or one an offline phone could
                // not make, leaves the local store as stale as it was: that
                // answer must not count as evidence of a refund
                do { try await AppStore.sync() } catch { allVerified = false }
            }
            var entitled = Set<String>()
            for await entitlement in Transaction.currentEntitlements {
                switch entitlement {
                case .verified(let t):
                    // consumables are counted below, one per unfinished
                    // transaction; never here as well, or one could count twice
                    if !Self.consumables.contains(t.productID) { entitled.insert(t.productID) }
                case .unverified:
                    allVerified = false
                @unknown default:
                    allVerified = false
                }
            }
            var skus = Array(entitled)
            for await unfinished in Transaction.unfinished {
                if case .verified(let t) = unfinished, Self.consumables.contains(t.productID) {
                    // A REFUNDED CONSUMABLE IS NOT OWED (1.9.0): finished
                    // here so it never reaches consume(), and never credited
                    if t.revocationDate != nil { await t.finish(); continue }
                    skus.append(t.productID)
                }
            }
            call.resolve(["skus": skus, "ok": allVerified])
        }
    }

    // MARK: - consume

    /// The career kept what was bought, so the receipt can be spent. Finishing
    /// is what lets the App Store sell the same consumable again - and until
    /// it happens, owned() keeps offering the purchase back.
    /// Finish ONE unfinished transaction for this product, AND SAY SO.
    ///
    /// This used to resolve empty. An empty resolve is indistinguishable from
    /// a resolve that found nothing to do, so the JavaScript side was left
    /// inferring the outcome by reading owned() again afterwards - which is
    /// wrong whenever the finish has landed but the read has not caught up,
    /// and catastrophic when the call is merely slow: the watchdog on the
    /// other side gives up, the finish lands a second later, and the receipt
    /// is gone with nothing banked against it. Answering the question
    /// directly costs one dictionary and removes the guess.
    ///
    /// `ok` is true when at least one transaction was actually finished.
    /// `count` is how many: at most one since 1.8.18, because a customer can
    /// legitimately hold two and each must be banked as its own credit.
    @objc func consume(_ call: CAPPluginCall) {
        guard let sku = call.getString("sku") else {
            call.resolve(["ok": false, "count": 0])
            return
        }
        Task {
            // ONE AT A TIME (1.8.18). This used to finish EVERY unfinished
            // transaction for the product and answer with the count, but the
            // game banks one credit per consume that lands, so two held
            // purchases became one credit and one payment was lost. Finishing
            // one per call lets the sweep in monetise.ts bank each in turn.
            var finished = 0
            for await unfinished in Transaction.unfinished {
                if case .verified(let t) = unfinished, t.productID == sku, t.revocationDate == nil {
                    await t.finish()
                    finished = 1
                    break
                }
            }
            call.resolve(["ok": finished > 0, "count": finished])
        }
    }

    /// ASK FOR A RATING, ONCE (1.9.3, owner: "Add a game review after 8
    /// games"). Apple's own review card over the game. Apple decides whether
    /// it shows (at most three times a year per person) and never says, so
    /// the answer is only "asked" or "unavailable". It sits on this plugin
    /// because it is the one native bridge already in the Xcode target.
    @objc func review(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let scene = UIApplication.shared.connectedScenes
                .first { $0.activationState == .foregroundActive } as? UIWindowScene
            guard let scene = scene else {
                call.resolve(["result": "unavailable"])
                return
            }
            if #available(iOS 16.0, *) {
                AppStore.requestReview(in: scene)
            } else {
                SKStoreReviewController.requestReview(in: scene)
            }
            call.resolve(["result": "asked"])
        }
    }
}
