
import { Icon } from '@iconify/react';
import DownloadIcon from '@mui/icons-material/Download';
import UploadIcon from '@mui/icons-material/Upload';
import moment from 'moment';
import React, { useMemo, useCallback } from 'react';
import {
    Button,
    CreateButton,
    Datagrid,
    Pagination,
    EditButton,
    Filter,
    List,
    SaveButton,
    Toolbar,
    TopToolbar,
    useNotify,
    useRecordContext,
    useRefresh,
    useResourceContext
} from 'react-admin';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAdminContext } from '../AdminContext';
import { postFetcher } from '../common/axios.jsx';
import { getFieldEdit, getFieldShow } from '../common/field';
import DynamicLayout from './DynamicLayout';
import { ifChecker } from '../common/format';
import { act } from '../common/actionParser';
//Custom Import Start

//Custom Import End

const DynamicTitle = () => {
    const record = useRecordContext();
    if (!record) return null;
    return <span></span>;
};

const EditToolbar = props => (
    <Toolbar {...props} >
        <SaveButton />
    </Toolbar>
);

const DynamicFilter = ({ custom, ...props }) => {
    const yml = useAdminContext();
    const resource = useResourceContext(props);
    const yml_entity = useMemo(() => {
        return yml.entity[resource]
    }, [yml, resource])

    return (
        <Filter {...props}>
            {
                yml_entity.crud?.search?.map(m => {
                    const field = yml_entity.fields.find(f => f.name == m.name)
                    return getFieldEdit({
                        field,
                        search: true,
                        globalFilter: custom?.globalFilterDelegate ? custom.globalFilterDelegate(resource) : {},
                    })
                })
            }
            {
                //Custom Filter Start

                //Custom Filter End
            }
        </Filter>
    )
};

const ListActions = ({ crud, custom, ...props }) => {
    const resource = useResourceContext(props);
    const fileInputRef = React.createRef();
    const notify = useNotify();
    const refresh = useRefresh();
    const location = useLocation()

    const convertFileToBase64 = async file => {

        if (file) {
            const arrayBuffer = await file.arrayBuffer(); // ArrayBuffer 얻기
            const uint8Array = new Uint8Array(arrayBuffer); // Uint8Array로 변환

            // Uint8Array를 문자열로 변환
            const binaryString = uint8Array.reduce((acc, byte) => acc + String.fromCharCode(byte), '');

            // Base64 인코딩
            return btoa(binaryString);
        } else {
            return null
        }
    };

    const handleImportFiles = async files => {
        const file = files[0];

        const base64 = await convertFileToBase64(file)
        await postFetcher(`/excel/${resource}/import`, {}, { base64 }).then(res => {
            if (res && res.r) {
                notify(
                    res.msg,
                    { type: 'success' },
                    {},
                    false
                );
                refresh();
            } else {
                notify(
                    res.msg,
                    { type: 'error' },
                    {},
                    false
                );
            }
        }).catch(e => {
            notify(
                e.message,
                { type: 'error' },
                {},
                false
            );
        });
    };

    const handleImportClick = () => {
        fileInputRef.current.click();
    };

    const handleExportClick = () => {
        const params = new URLSearchParams(location.search);
        let filter = params.get("filter")
        if (filter)
            filter = JSON.parse(filter)
        else
            filter = {}
        const globalFilter = custom?.globalFilterDelegate ? custom.globalFilterDelegate(resource) : {}
        let mergedFilter = {}
        if (globalFilter) {
            mergedFilter = { ...filter, ...globalFilter }
        }
        postFetcher(`/excel/${resource}/export`, {}, { filter: mergedFilter }).then(r => {
            if (!r.r) {
                notify(
                    r.msg ? r.msg : 'xlsx 생성에 실패하였습니다.',
                    'warning',
                    {},
                    false
                );
            } else if (r && r.r) {
                const link = document.createElement('a');
                link.href = r.url;
                const today = moment().format('YYYYMMDDHHmmss');
                link.setAttribute('download', `${today}.csv`);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);

                notify(
                    'Download Start...',
                    'info',
                    {},
                    false
                );
            }
        });
    }

    const createDefault = useMemo(() => {
        let search = ''
        if (Array.isArray(crud.create)) {
            const params = new URLSearchParams(location.search);
            let filter = params.get("filter")
            if (filter)
                filter = JSON.parse(filter)
            else
                filter = null

            if (filter) {
                crud.create.forEach(f => {
                    if (f.default) {
                        let q = f.default
                        // ex) default: 2 q is integer, do nothing 
                        if(typeof q == 'number') { 
                            
                        }
                        else if (q.startsWith('$')) {
                            q = q.replace('$', '')
                            if (search !== '')
                                search += '&'
                            search += `${q}=${filter[q]}`
                        }
                    }
                })
            }
        }
        return search
    }, [crud.create, location])

    return (
        <TopToolbar>
            {crud?.create && <CreateButton to={{ pathname: `/${resource}/create`, search: createDefault }} />}
            {crud?.import && <>
                <input
                    type="file"
                    accept=".xlsx"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    onChange={e => handleImportFiles(e.target.files)}
                />
                <Button onClick={handleImportClick} startIcon={<UploadIcon />} label='Import' />
            </>}
            {crud?.export && <Button onClick={handleExportClick} startIcon={<DownloadIcon />} label='Export' />}
        </TopToolbar>
    );
};


const RowButton = ({ crud_field }) => {
    const navigate = useNavigate()
    const record = useRecordContext()
    const { setPopup } = useAdminContext()
    return <Button label={crud_field.label}
        startIcon={crud_field.icon ? <Icon icon={crud_field.icon} /> : null}
        onClick={(e) => {
            e.stopPropagation()
            e.preventDefault()
            crud_field.action.forEach(a => {
                act(a, record, {
                    navigate,
                    setPopup
                })
            })
    }} />
}

export const DynamicList = ({ custom, ...props }) => {
    const navigate = useNavigate()
    const refresh = useRefresh();
    const yml = useAdminContext();
    const resource = useResourceContext(props);
    const authority = yml?.admin?.authority || null;

    const crud = useMemo(() => {
        const base = yml.entity[resource].crud || {
            show: true,
            edit: true,
            create: true,
            delete: true,
            list: true,
            import: false,
            export: false,
        };
        if (!authority) return base;
        return {
            ...base,
            create: authority.create === false ? false : base.create,
            edit: authority.edit === false ? false : base.edit,
            show: authority.show === false ? false : base.show,
            delete: authority.delete === true ? (base.delete ?? false) : false,
            list: authority.list === false ? false : base.list,
        };
    }, [yml, resource, authority])

    const fields = useMemo(() => {
        return yml.entity[resource].fields
    }, [yml, resource])

    const findField = useCallback((name) => {
        let name_array = name.split('.')[0]
        let r = fields.find(f => f.name == name_array)
        if (!r)
            r = fields.find(f => f.name == name)
        return r;
    }, [fields])

    const shouldShowFields = useCallback(( crud_field ) => {
        if (crud_field.authority && crud_field.authority !== authority?.name)
            return false

        if (
            fields.map(a => a.name).includes(crud_field.name)
            || crud_field.type == 'button'
        )
            return true

        if (crud_field.name.includes('.')) {
            let name_array = crud_field.name.split('.')
            let current_fields = fields
            for(let i=0; i<name_array.length; i++) {
                let field = current_fields.find(f => f.name == name_array[i])
                if(!field) return false
                if(i == name_array.length - 1) return true
                if(field.fields) current_fields = field.fields
                else return false
            }
        }

        return false

    }, [fields, authority])
    
    const sort = useMemo(() => {
        const key_field = fields.find(f=>f.key)
        if(crud.list == true) {
            if(key_field)
                return { field: key_field.name, order: 'DESC' }
        }
        else if(crud.list) {
            let sort_field = crud.list.find(f=>f.sort)
            if(sort_field)
                return { field: sort_field.name, order: sort_field.desc ? 'DESC' : 'ASC' }
            else if(key_field)
                return { field: key_field.name, order: 'DESC' }
            else
                return { field: 'id', order: 'DESC' }
        }
        
    }, [crud.list, fields])

    return (
        <DynamicLayout entity={yml.entity[resource]} custom={custom}>
            <List {...props} filters={<DynamicFilter custom={custom} />} mutationMode='optimistic'
                exporter={false}
                empty={crud.create ? undefined : false}
                sort={sort}
                perPage={yml?.front?.appearance?.pagination?.rowsPerPage || 50}
                pagination={<Pagination rowsPerPageOptions={yml?.front?.appearance?.pagination?.rowsPerPageOptions || [5, 10, 30, 50, 100]} />}
                actions={<ListActions crud={crud} custom={custom} />}
                filter={custom?.globalFilterDelegate ? custom.globalFilterDelegate(resource) : {}}
            //Custom List Action Start

            //Custom List Action End
            >
                {
                    //Custom List Body Start

                    //Custom List Body End
                }
                <Datagrid rowClick={crud.show ? "show" : false}
                    bulkActionButtons={crud.delete ? true : false}
                >
                    {crud.list == true && fields.map(m => {
                        return getFieldShow({
                            field: m,
                            isList: true
                        })
                    })}
                    {crud.list != true && crud.list
                        .filter(f => f.name)
                        .filter(f => shouldShowFields(f))
                        .map((crud_field, index) => {
                            if(crud_field.type == 'button') {
                                return <RowButton key={index} crud_field={crud_field} />
                            } else {
                                let m = findField(crud_field.name)
                                return getFieldShow({
                                    crud_field,
                                    field: m,
                                    isList: true
                                })
                            }
                        })}

                    {crud.edit && <EditButton />}
                </Datagrid>
            </List>
        </DynamicLayout>
    )
};


export default DynamicList;