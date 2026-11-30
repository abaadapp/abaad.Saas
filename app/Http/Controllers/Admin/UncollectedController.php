<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Demo;
use App\Support\Receivables;
use App\Support\UncollectedList;
use Inertia\Inertia;
use Inertia\Response;

/**
 * «الطلبات والفواتير غير المحصّلة» — تبويبٌ بجوار الذمم المدينة، يُقرأ ولا يكتب.
 *
 * البابُ يسأل «المالية» (`CheckAbility`) ثمّ فعلَه `receivables.uncollected.view`
 * على المسار. ولا يكتب شيئًا: لا قيدَ ولا صفَّ ولا حالَ رابط — انظر `UncollectedList`.
 */
class UncollectedController extends Controller
{
    public function index(): Response
    {
        $user = auth()->user();
        $bid = (int) ($user->business_id ?? Demo::bid());
        // والفرعُ فرعُ الشريط كما تقرؤه «مستحقات العملاء» في اللوحة (`Receivables::outstanding`)
        $branch = Demo::currentBranchId();

        $list = UncollectedList::build($bid, $branch);
        $actions = UncollectedList::actionsFor($user, $bid);

        return Inertia::render('Admin/Finance/Uncollected', [
            'rows' => array_map(fn (array $row) => $row + ['actions' => $actions($row)], $list['rows']),
            'totals' => $list['totals'],
            'flags' => $list['flags'],
            'statuses' => collect(UncollectedList::STATUSES)->map(fn ($label) => __($label))->all(),
            'sources' => collect(UncollectedList::SOURCES)->map(fn ($label) => __($label))->all(),
            'buckets' => collect(Receivables::BUCKETS)->mapWithKeys(fn ($b) => [$b['key'] => __($b['label'])])->all(),
            'scope' => $branch !== null ? Demo::currentBranchName() : null,
        ]);
    }
}
